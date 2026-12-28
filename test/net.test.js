// 8 pretend phones: join, steer, drop, come back to the same seat; refusals, junk, floods, path escapes, relay delay.
// node test/net.test.js   (uses port 8799, or PORT)
const { spawn } = require('child_process'), WebSocket = require('ws'), assert = require('assert'), path = require('path'), os = require('os'), http = require('http');
const PORT = +process.env.PORT || 8799, U = 'ws://localhost:' + PORT, wait = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT } });
let srvErr = ''; srv.stderr.on('data', d => (srvErr += d));
const open = (p, o = {}, base = U) => new Promise((ok, no) => { const w = new WebSocket(base + p, o); w.box = []; w.on('message', d => { try { w.box.push(JSON.parse(d)); } catch {} }); w.on('open', () => ok(w)); w.on('error', no); w.on('unexpected-response', () => no(new Error('refused'))); });
const refused = (p, o, base) => open(p, o, base).then(w => new Promise(r => { if (w.readyState > 1) return r(true); w.on('close', () => r(true)); setTimeout(() => r(w.readyState > 1), 400); }), () => true);
const got = async (w, f, ms = 1000) => { for (let i = 0; i < ms / 5; i++) { const m = w.box.find(f); if (m) return m; await wait(5); } throw new Error('timeout, saw ' + JSON.stringify(w.box.slice(-3))); };
const closed = w => new Promise(r => (w.readyState === 3 ? r() : w.on('close', r)));
const get = (p, headers = {}, method = 'GET') => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { host: 'localhost:' + PORT, ...headers } }, res => { let b = ''; res.on('data', c => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: b })); }); r.on('error', no); r.end(); });
const step = s => console.log('  ' + s);
(async () => {
  await new Promise(r => srv.stdout.once('data', r));
  const { room } = JSON.parse((await get('/room.json')).body), host = await open('/host');

  // --- files: no escapes, no strange methods, no rebinding names
  for (const p of ['/..%2fserver.js', '/%2e%2e/server.js', '/..%5cserver.js', '/js/..%2f..%2fserver.js', '/%00', '/index.html::$DATA', '/C:/Windows/win.ini', '/%c0%ae%c0%ae/server.js', '/pad/../../package.json'])
    assert.notEqual((await get(p)).status, 200, 'escape ' + p);
  assert.equal((await get('/js/catalog.js')).status, 200); assert.equal((await get('/p')).status, 200);
  assert.equal((await get('/js/catalog.js', {}, 'POST')).status, 405);
  assert.equal((await get('/', { host: 'evil.example:' + PORT })).status, 421);
  assert.equal((await get('/room.json', { host: '192.168.0.2:' + PORT })).status, 403);
  step('files: escapes, methods and rebinding refused');

  // --- only this laptop can host: from the LAN address the host socket and the room code are refused
  const lan = Object.values(os.networkInterfaces()).flat().find(a => a && (a.family === 'IPv4' || a.family === 4) && !a.internal);
  if (lan) {
    assert.ok(await refused('/host', {}, `ws://${lan.address}:${PORT}`), 'host from LAN must be refused');
    assert.equal(await new Promise(ok => http.get({ host: lan.address, port: PORT, path: '/room.json' }, r => { r.resume(); ok(r.statusCode); })), 403);
    step('host and room code refused from ' + lan.address);
  } else step('no LAN address on this machine: skipped the remote-host check');
  assert.ok(await refused('/pad', { origin: 'http://evil.example' }), 'foreign origin');
  assert.ok(await refused('/elsewhere'), 'unknown path');

  // --- refusals
  const bad = await open('/pad'); bad.send(JSON.stringify({ t: 'join', room: 'nope' })); assert.equal((await got(bad, m => m.t === 'no')).why, 'room');
  bad.send(JSON.stringify({ t: 'check', room })); assert.equal((await got(bad, m => m.t === 'ok')).full, false); bad.close();

  // --- junk must not crash anything
  const junk = await open('/pad');
  for (const d of ['', 'null', '[]', '1', '"x"', '{"t":null}', '{"t":"join","room":{"toString":1}}', '{"t":"in","x":"1e999","z":[1]}', '{"__proto__":{"t":"join"}}', Buffer.from([0, 255, 1]), '{"t":"look","tub":"x"}', '{"t":"join","room":null,"token":{}}'])
    junk.send(d);
  host.send('null'); host.send('{"t":"kick","seat":"length"}'); host.send('{"t":"pad","seat":"__proto__","m":{}}'); host.send('{"t":"pad","seat":99,"m":1}'); host.send('{"t":"kick","seat":-1}');
  await wait(100); junk.send(JSON.stringify({ t: 'ping', n: 5 })); assert.equal((await got(junk, m => m.t === 'pong')).n, 5);
  const big = await open('/pad'); big.send(JSON.stringify({ t: 'look', name: 'x'.repeat(5000) })); await closed(big); junk.close();
  step('junk messages ignored, oversize message closes only that socket');

  // --- 8 phones
  const pads = []; for (let i = 0; i < 8; i++) { const p = await open('/pad'); p.send(JSON.stringify({ t: 'join', room, name: '<b>P' + i, driver: i, tub: { a: i, b: 1, p: 2, f: 3 } })); p.seat = await got(p, m => m.t === 'seat'); pads.push(p); }
  assert.deepEqual(pads.map(p => p.seat.seat), [0, 1, 2, 3, 4, 5, 6, 7]); assert.equal(pads[0].seat.name, 'bP0');
  const nine = await open('/pad'); nine.send(JSON.stringify({ t: 'check', room })); assert.equal((await got(nine, m => m.t === 'ok')).full, true);
  nine.send(JSON.stringify({ t: 'join', room, name: 'nine' })); assert.equal((await got(nine, m => m.t === 'no')).why, 'full');

  // --- relay delay at 60 messages a second from all 8
  const lag = [], sent = {}; host.on('message', d => { const m = JSON.parse(d); if (m.t === 'in' && sent[m.x.toFixed(4)]) lag.push(performance.now() - sent[m.x.toFixed(4)]); });
  for (let k = 0; k < 120; k++) { pads.forEach((p, i) => { const x = (k * 8 + i) / 1000; sent[x.toFixed(4)] = performance.now(); p.send(JSON.stringify({ t: 'in', x, z: 9, b: 1 })); }); await wait(16); }
  await wait(80); lag.sort((a, b) => a - b); assert.equal(lag.length, 960); assert.equal(host.box.filter(m => m.t === 'in').pop().z, 1);

  // --- a flooding phone is cut off; the others keep working
  const flood = pads[7]; for (let i = 0; i < 1500; i++) flood.send('{"t":"in","x":0.5,"z":0,"b":1}');
  await closed(flood); await got(host, m => m.t === 'drop' && m.seat === 7);
  pads[0].send(JSON.stringify({ t: 'in', x: .25, z: 0 })); await got(host, m => m.t === 'in' && m.seat === 0 && m.x === .25);
  step('a flood of 1500 messages drops only the flooder');

  // --- drop and come back to the same seat, name and paint intact
  pads[3].terminate(); await got(host, m => m.t === 'drop' && m.seat === 3);
  const re = await open('/pad'); re.send(JSON.stringify({ t: 'join', room, token: pads[3].seat.token }));
  const back = await got(re, m => m.t === 'seat'); assert.equal(back.seat, 3); assert.equal(back.name, 'bP3'); assert.deepEqual(back.tub, { a: 3, b: 1, p: 2, f: 3 });
  await got(host, m => m.t === 'back' && m.seat === 3);
  // the same token from a second tab moves the seat there; the first tab is told
  const twin = await open('/pad'); twin.send(JSON.stringify({ t: 'join', room, token: pads[3].seat.token })); assert.equal((await got(twin, m => m.t === 'seat')).seat, 3);
  await got(re, m => m.t === 'moved'); await closed(re);

  // --- kicked: told, cannot retake the seat with the old token, may join fresh
  host.send(JSON.stringify({ t: 'kick', seat: 2 })); await got(pads[2], m => m.t === 'kicked'); await closed(pads[2]);
  const k2 = await open('/pad'); k2.send(JSON.stringify({ t: 'join', room, token: pads[2].seat.token })); assert.equal((await got(k2, m => m.t === 'no')).why, 'kicked');
  k2.send(JSON.stringify({ t: 'join', room, name: 'New' })); assert.equal((await got(k2, m => m.t === 'seat')).seat, 2);

  // --- host leaves and comes back: phones hear nohost / host
  host.close(); await got(pads[0], m => m.t === 'nohost');
  const host2 = await open('/host'); await got(pads[0], m => m.t === 'host'); assert.ok((await got(host2, m => m.t === 'seats')).seats.length >= 7);
  host2.send(JSON.stringify({ t: 'pad', seat: 0, m: { t: 'fx', k: 'hit', p: 9 } })); await got(pads[0], m => m.t === 'fx' && m.p === 9);
  step('kick, second tab, host restart');

  // --- connection flood from one machine is capped, server lives on
  const many = []; for (let i = 0; i < 70; i++) many.push(open('/pad').catch(() => null)); const ok = (await Promise.all(many)).filter(Boolean);
  assert.ok(ok.length < 70, 'socket cap'); ok.forEach(w => w.terminate());
  await wait(100); assert.equal((await get('/js/catalog.js')).status, 200);
  assert.ok(!/Kept running/.test(srvErr), 'server hit an exception: ' + srvErr);
  console.log('ok   8 phones, drop + return, refusals, junk, floods. relay delay median', lag[480].toFixed(2) + 'ms', 'p99', lag[950].toFixed(2) + 'ms', 'max', lag[959].toFixed(2) + 'ms');
  srv.kill(); process.exit(0);
})().catch(e => { console.error('FAIL', e.message, srvErr); srv.kill(); process.exit(1); });
