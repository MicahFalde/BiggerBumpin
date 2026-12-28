// The online link's door: only the phone page and its files, never the game page, the room code or the host line. A stand-in for cloudflared, so no internet is needed.
// node test/far.test.js   (uses port 8958, or PORT)
const { spawn } = require('child_process'), WebSocket = require('ws'), assert = require('assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const PORT = +process.env.PORT || 8958, H = 'made-up-name.trycloudflare.com', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-')), fake = path.join(dir, 'cloudflared'), wait = ms => new Promise(r => setTimeout(r, ms));
fs.writeFileSync(fake, `#!${process.execPath}\nconsole.error('| https://${H} |\\nto ' + process.argv.pop());setTimeout(()=>console.error('INF Registered tunnel connection'),50);setInterval(()=>{},1e3)`, { mode: 0o755 });
const seen = path.join(dir, 'port'); fs.appendFileSync(fake, `;require('fs').writeFileSync(${JSON.stringify(seen)},process.pid+'')`);
const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, CLOUDFLARED: fake } });
const open = (url, o) => new Promise((ok, no) => { const w = new WebSocket(url, o); w.box = []; w.pics = []; w.on('message', (d, bin) => (bin ? w.pics.push(d) : w.box.push(JSON.parse(d)))); w.on('open', () => ok(w)); w.on('error', no); });
const got = async (w, f) => { for (let i = 0; i < 400; i++) { const m = w.box.find(f); if (m) return m; await wait(5); } throw new Error('timeout, saw ' + JSON.stringify(w.box.slice(-3))); };
(async () => {
  await new Promise(r => srv.stdout.once('data', r)); const host = await open(`ws://localhost:${PORT}/host`);
  const pad = await open(`ws://localhost:${PORT}/pad`), room = await new Promise(ok => http.get(`http://localhost:${PORT}/room.json`, r => { let b = ''; r.on('data', c => (b += c)); r.on('end', () => ok(JSON.parse(b).room)); }));
  pad.send(JSON.stringify({ t: 'share' })); await wait(80); assert.ok(!host.box.some(m => m.t === 'share'), 'a phone with no seat cannot open the link');
  pad.send(JSON.stringify({ t: 'join', room, name: 'Near' })); assert.equal((await got(pad, m => m.t === 'seat')).far, false); pad.send(JSON.stringify({ t: 'share' }));
  const s = await got(pad, m => m.t === 'share' && m.url); assert.equal(s.url, `https://${H}/p?${room}`); await got(host, m => m.t === 'share' && m.url);
  const out = require('child_process').execSync(`lsof -nP -a -p ${srv.pid} -iTCP -sTCP:LISTEN -Fn`).toString(), far = +out.match(/n127\.0\.0\.1:(\d+)/)[1];
  const get = (p, h = H) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: far, path: p, headers: { host: h } }, r => { let b = ''; r.on('data', c => (b += c)); r.on('end', () => ok({ s: r.statusCode, b })); }).on('error', no));
  for (const p of ['/p?' + room, '/', '/pad/pad.js', '/pad/watch.js', '/js/config.js', '/js/catalog.js', '/js/views/items.js']) assert.equal((await get(p)).s, 200, p);
  assert.ok((await get('/')).b.includes('id="drive"'), 'the bare address is the phone page');
  for (const p of ['/room.json', '/index.html', '/js/main.js', '/js/net.js', '/pad/../js/main.js', '/pad/..%2f..%2fserver.js', '/pad/%2e%2e/index.html', '/server.js']) assert.notEqual((await get(p)).s, 200, p);
  assert.equal((await get('/p', 'localhost')).s, 421); assert.equal((await get('/p', 'evil.example')).s, 421);
  const F = `ws://127.0.0.1:${far}`, no = (p, h) => open(F + p, { headers: { host: H, ...h } }).then(() => false, () => true);
  assert.ok(await no('/host'), 'nobody far away can be the host'); assert.ok(await no('/host', { host: 'localhost' })); assert.ok(await no('/pad', { origin: 'https://evil.example' }));
  const g = await open(F + '/pad', { headers: { host: H } }); for (let i = 0; i < 6; i++) g.send(JSON.stringify({ t: 'check', room: 'AAA' + i })); await new Promise(r => g.on('close', r));
  const f = await open(F + '/pad', { headers: { host: H, origin: 'https://' + H } }); f.send(JSON.stringify({ t: 'join', room, name: 'Far' })); const me = await got(f, m => m.t === 'seat'); assert.equal(me.far, true);
  f.send(JSON.stringify({ t: 'rtc', d: 'y'.repeat(15000) })); assert.equal((await got(host, m => m.t === 'rtc')).seat, me.seat);
  host.send(Buffer.concat([Buffer.from([1 << me.seat]), Buffer.from('picture')])); await wait(100); assert.equal(String(f.pics[0]), 'picture'); assert.equal(pad.pics.length, 0, 'only the phone that asked gets pictures');
  const kid = +fs.readFileSync(seen); host.send(JSON.stringify({ t: 'online', on: false })); await new Promise(r => f.on('close', r)); assert.equal(pad.readyState, 1, 'phones in the room stay'); await wait(200); assert.throws(() => process.kill(kid, 0), 'the tunnel is gone'); assert.equal((await get('/p')).s, 421);
  console.log('ok   the online door'); srv.kill(); process.exit(0);
})().catch(e => { console.error('FAIL', e); srv.kill(); process.exit(1); });
