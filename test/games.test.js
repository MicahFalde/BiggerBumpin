// The rules of the newer modes, one short scene each, no bots: node test/games.test.js
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js'); load('saws.js'); for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
for (const f of require('fs').readdirSync(__dirname + '/old')) require(__dirname + '/old/' + f); // bare floors these scenes are set on
const DT = TT.CONFIG.step; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
// A flat bare floor (the plaza without its walls), everyone parked far apart along the back, no countdown.
function world(mode, n, o) {
  const w = TT.createWorld(Object.assign({ arena: 'plaza', mode, seed: 7, items: false, seats: Array.from({ length: n }, (_, i) => ({ name: 'T' + i, team: i % 2 })) }, o)); bare(w); w.events.length = 0; return w;
}
function bare(w) { w.phase = 'play'; w.phaseT = 0; w.walls = []; w.arena = Object.assign({}, w.arena, { step: null, lanes: [] }); w.tubs.forEach((t, i) => put(t, -14 + i * 4, 9)); }
const put = (t, x, z, vx, vz, a) => Object.assign(t, { x, z, y: 0, vx: vx || 0, vz: vz || 0, a: a || 0, w: 0, safe: 0, stun: 0, state: 'drive', input: { x: 0, z: 0, boost: false, item: false } });
const run = (w, s, each) => { for (let i = 0; i < Math.round(s / DT) && w.phase !== 'over'; i++) { if (each) each(); TT.step(w, DT); } };
const evs = (w, t) => { const e = w.events.filter(q => !t || q.t === t); w.events.length = 0; return e; };
const near = (a, b, e) => Math.abs(a - b) < (e || .1);

{ // Own the Puck
  const w = world('own', 4), p = w.m.puck, [a, b] = w.tubs; Object.assign(p, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 });
  run(w, 1); ok(w.m.own === -1 && w.m.held.every(v => v === 0), 'own: nobody is timed before the first touch');
  Object.assign(p, { x: 0, z: 0, vx: 0, vz: 0 }); put(a, -2.4, 0, 9); run(w, .3); const e = evs(w, 'take'); ok(w.m.own === 0 && e.length === 1 && e[0].id === 0 && e[0].from === -1, 'own: a hit makes it yours, said once');
  ok(Math.hypot(p.vx, p.vz) > 12, 'own: a puck that changes hands flies clear (' + Math.hypot(p.vx, p.vz).toFixed(0) + ')');
  put(a, -14, 9); const h0 = w.m.held[0]; run(w, 2, () => Object.assign(p, { x: 0, z: 0, vx: 1, vz: 0 })); ok(near(w.m.held[0] - h0, 2, .05) && w.m.held[1] === 0, 'own: the clock runs for the owner only');
  put(b, 2.4, 0, -9, 0, Math.PI); Object.assign(p, { x: 0, z: 0, vx: 0, vz: 0 }); run(w, .4); ok(w.m.own === 1, 'own: a rival takes it'); put(b, -10, 9); const f = w.m.held[0]; run(w, 1, () => Object.assign(p, { x: 0, z: 0, vx: 1, vz: 0 })); ok(w.m.held[0] === f && w.m.held[1] > 1, 'own: then the clock runs for them');
  w.m.held = [50, 20, 1, 0]; w.m.left = .05; run(w, .3); ok(w.phase === 'over' && w.result[0].id === 0, 'own: most seconds wins when time is up');
  const q = world('own', 4, { teams: true }); q.m.own = 0; run(q, 1, () => Object.assign(q.m.puck, { x: 0, z: 0, y: 0, vx: 1, vz: 0 })); q.m.own = 2; run(q, 1.1, () => Object.assign(q.m.puck, { x: 0, z: 0, y: 0, vx: 1, vz: 0 })); ok(q.m.goals[0] === 2 && q.m.goals[1] === 0, 'own teams: team mates add up');
}
{ // King of the Hill
  const w = world('hill', 3), m = w.m, [a, b] = w.tubs; m.x = 0; m.z = 0; put(a, 0, 0); run(w, 2); ok(m.king === 0 && near(m.pt[0], 2), 'hill: a point a second in the ring'); ok(evs(w, 'crown').length === 1, 'hill: crowned once');
  put(b, 3, 0); run(w, 1); ok(m.king === 0 && m.pt[1] === 0, 'hill: a newcomer waits their turn'); put(a, -14, 9); run(w, .5); put(a, 0, -2); run(w, .2); ok(m.king === 0, 'hill: knocked out for half a second keeps the crown'); put(a, -14, 9); run(w, 1.5); ok(m.king === 1, 'hill: out for longer and it passes on');
  m.t = 3.05; const x = m.x, z = m.z; run(w, .2); const n = evs(w, 'hillNext')[0]; ok(n && Math.hypot(n.x - x, n.z - z) > 8, 'hill: three seconds of warning, and the next place is a drive away'); run(w, 3); ok(m.x === n.x && m.z === n.z && evs(w, 'hill').length === 1, 'hill: it goes where it said');
  const q = world('hill', 4, { teams: true }); q.m.x = q.m.z = 0; put(q.tubs[0], 0, 0); put(q.tubs[1], 2.4, 0); run(q, 1); ok(q.m.goals[0] + q.m.goals[1] === 0, 'hill teams: one each is a stand-off'); put(q.tubs[2], -2.4, 0); run(q, 1.1); ok(q.m.goals[0] === 1 && q.m.goals[1] === 0, 'hill teams: more cars in it scores');
}
{ // Capture the Flag
  const w = world('flag', 4), [f0, f1] = w.m.flags, [a, b, c] = w.tubs, away = () => { put(b, 0, 12); put(c, 4, 12); put(w.tubs[3], 0, -12); };
  away(); put(a, f1.x, f1.z); run(w, DT); ok(f1.state === 'carried' && f1.by === 0, 'flag: drive onto theirs to take it'); put(a, 0, 0); run(w, 1.1); ok(near(f1.x, a.x) && near(f1.z, a.z), 'flag: it rides along');
  put(b, 3.4, 0, -6, 0, Math.PI); put(a, 0, 0); run(w, .3); ok(f1.state === 'carried', 'flag: a tap does not shake it loose'); put(a, 0, 0); put(b, 3.2, 0, -19, 0, Math.PI); run(w, .3); ok(f1.state === 'down' && evs(w, 'loose').length === 1, 'flag: a hard bump does');
  put(a, 0, 12); put(b, 8, 12); run(w, .8); put(b, f1.x, f1.z); run(w, .1); ok(f1.state === 'home' && f1.x === f1.bx, 'flag: touch your own to send it back');
  put(b, 8, 12); put(a, f1.bx, f1.bz); run(w, .1); put(a, f0.bx, f0.bz); run(w, .1); ok(w.m.goals[0] === 1 && a.score === 1 && f1.state === 'home', 'flag: home with it is a point'); w.m.goals[0] = 4; put(a, f1.bx, f1.bz); run(w, .1); put(a, f0.bx, f0.bz); run(w, .1); ok(w.phase === 'over' && w.result[0].team === 0, 'flag: five wins');
}
{ // damage, Wreckers
  const face = { a: 0, x: 0, z: 0 }, side = { a: Math.PI / 2, x: 0, z: 0 }, v = { x: 2, z: 0 }, K = TT.kit; const [n10] = K.crash(face, v, 10), [n20, back] = K.crash(face, v, 20), [s20, sb] = K.crash(side, v, 20), [b20] = K.crash(Object.assign({ boosting: true }, face), v, 20);
  ok(K.crash(face, v, 4)[0] === 0 && n20 > n10 * 2.5, `damage: a tap is free, twice the speed costs far more (${n10.toFixed(1)} then ${n20.toFixed(1)})`); ok(back < n20 * .15 && s20 < n20 * .5 && sb > back, 'damage: the nose hurts them, not you; a side swipe hurts both a little'); ok(b20 > n20 * 1.3, 'damage: boost costs the most');
  const w = world('wreck', 2), [a, b] = w.tubs; put(a, -3, 0, 20); put(b, 0, 0); run(w, .3); ok(b.hp < 90 && a.hp > b.hp + 5, `wreck: a ram, ${a.hp.toFixed(0)} against ${b.hp.toFixed(0)}`); b.hp = 1; put(b, 0, 0); put(a, -3, 0, 20); run(w, .3); ok(b.state === 'wait' && a.score === 1 && evs(w, 'wreck')[0].by === 0, 'wreck: at zero it is wrecked and the other scores'); run(w, 3.2); ok(b.state === 'drive' && b.hp === 100, 'wreck: and it comes back whole');
  const q = world('wreck', 4, { teams: true }); put(q.tubs[0], -3, 0, 20); put(q.tubs[2], 0, 0); run(q, .3); ok(q.tubs[2].hp === 100, 'wreck teams: no harm to a team mate');
}
{ // saws, in a mode with health and one without
  const w = world('wreck', 2), t = w.tubs[0]; put(t, 0, 0); TT.saws.launch(w, { x1: -8, z1: 0, x2: 8, z2: 0 }); run(w, 1.5); ok(t.hp === 100 && t.vx === 0, 'saw: nothing happens while it warns'); run(w, 1.2, () => { t.x = Math.max(t.x, -2); }); ok(evs(w, 'sawHit').length === 1 && t.hp === 70, 'saw: cuts 30 once');
  const p = TT.saws.launch(w, { x1: -8, z1: 0, x2: 8, z2: 0 }, { warn: .1 }); let n = 0; t.hp = 100; run(w, .5, () => { put(t, p.x + 1, 0); }); ok(evs(w, 'sawHit').length === 1, 'saw: held against the blade, still one cut in the second'); run(w, 3); ok(!w.props.some(q => q.kind === 'saw'), 'saw: goes back in at the far end');
  const q = world('hill', 2), u = q.tubs[0]; put(u, 0, 0); TT.saws.launch(q, { x1: -8, z1: 0, x2: 8, z2: 0 }); ok(TT.saws.avoid(q).length === 0, 'saw: a fresh lane may still be crossed'); run(q, 1.2); ok(TT.saws.avoid(q).length > 4, 'saw: bots then keep out of it'); run(q, 1.2); ok(u.x > 1 && u.stun >= 0, 'saw: knocks cars about in a mode without health');
  let lanes = 0; q.walls = []; for (let i = 0; i < 20; i++) if (TT.saws.lane(q)) lanes++; ok(lanes > 15, 'saw: finds lanes');
}
{ // Scrap
  const w = world('scrap', 3), [a, b, c] = w.tubs; run(w, .1); b.hp = .4; TT.modes.scrap.hurt(w, b, 5, 0); ok(b.state === 'out' && a.broke === 1 && w.phase === 'play', 'scrap: broken is out for the round'); run(w, 6); ok(b.state === 'out', 'scrap: and stays out'); TT.modes.scrap.hurt(w, c, 200, 0); run(w, .1); ok(a.wins === 1 && w.round === 1 && evs(w, 'roundEnd').length === 1, 'scrap: last one running takes the round');
  run(w, 8); ok(w.round === 2 && w.tubs.every(t => t.hp === 100 && t.state === 'drive'), 'scrap: everyone is whole again in the next'); w.phase = 'play'; TT.modes.scrap.hurt(w, b, 200, 0); TT.modes.scrap.hurt(w, c, 200, 0); run(w, .1); ok(w.phase === 'over' && w.result[0].id === 0, 'scrap: two rounds win it');
  const q = world('scrap', 4, { teams: true }); TT.modes.scrap.hurt(q, q.tubs[1], 200, 0); TT.modes.scrap.hurt(q, q.tubs[0], 200, 3); run(q, .05); ok(q.phase === 'play', 'scrap teams: a side with a car left is still in it'); TT.modes.scrap.hurt(q, q.tubs[3], 200, 2); run(q, .05); ok(q.tubs[0].wins === 1 && q.tubs[2].wins === 1, 'scrap teams: the whole side takes the round');
}
{ // Short Fuse
  const w = world('fuse', 3), m = w.m; run(w, 1.6); ok(m.bombs.length === 1, 'fuse: one bomb for a small group'); const h = w.tubs[m.bombs[0].id], o = w.tubs.find(t => t !== h), z = w.tubs.find(t => t !== h && t !== o); put(z, 0, 12); m.bombs[0].hot = 0; put(h, -3, 0, 12); put(o, 0, 0); run(w, .3); ok(m.bombs[0].id === o.id && evs(w, 'pass').length === 1, 'fuse: a bump hands it over'); put(h, -3, 0, 12); put(o, 0, 0); m.bombs[0].hot = .5; run(w, .25); ok(m.bombs[0].id === o.id, 'fuse: no handing straight back');
  put(h, 3, 0); put(o, 0, 0); m.bombs[0].t = .02; run(w, .05); ok(o.state === 'out' && h.vx > 5 && evs(w, 'boom').length === 1, 'fuse: it blows, the holder is out and the near one is thrown'); run(w, 1.7); m.bombs[0].t = .01; run(w, .1); ok(w.phase === 'over' && w.result[0].id === w.tubs.find(t => t.state !== 'out').id && w.tubs.map(t => t.score).sort().join() === '0,1,2', 'fuse: the last car left wins');
  const q = world('fuse', 8); run(q, 4); ok(q.m.bombs.length === 2 && q.m.bombs[0].id !== q.m.bombs[1].id, 'fuse: two bombs for a full house, never on one car');
}
{ // Rust
  const w = world('rust', 4), m = w.m; run(w, .9); const r = w.tubs.find(t => t.rust), c = w.tubs.find(t => !t.rust); ok(w.tubs.filter(t => t.rust).length === 1, 'rust: one starts rusty'); m.hot[r.id] = 0; put(r, -3, 0, 14); put(c, 0, 0); run(w, .3); ok(c.rust && r.pts === 5, 'rust: it spreads by touch, five to the one who spread it');
  const d = w.tubs.find(t => !t.rust); put(r, 9, 9); put(c, -3, 0, 14); put(d, 0, 0); run(w, .3); ok(!d.rust, 'rust: a fresh one cannot pass it on yet'); put(r, 9, 9); put(c, -9, -9); const s = d.pts; run(w, 1); ok(near(d.pts - s, 1), 'rust: a second clean is a point'); m.left = .02; run(w, .1); ok(evs(w, 'roundEnd').length === 1 && d.pts > s + 5, 'rust: the round ends on the clock, with five for staying clean');
}
{ // Live Wire
  const w = world('wire', 3), m = w.m, [a, b] = w.tubs, M = TT.modes.wire; m.pads = [{ x: 0, z: 0 }]; m.spot = { x: 8, z: 0 }; put(a, 0, 0); run(w, 2); ok(a.charge === 4 && a.score === 0, 'wire: about two notches a second on a pad (' + a.charge + ' in 2 s)'); run(w, 3); ok(a.charge === 10, 'wire: ten is full');
  ok(M.value(10) === 18 && M.value(5) === 6, 'wire: a full load is worth three times a half'); put(b, 3.2, 0, -20, 0, Math.PI); run(w, .3); const s = evs(w, 'spill'), left = a.charge, loose = w.props.filter(p => p.kind === 'spark').length; ok(s.length === 1 && s[0].by === 1 && s[0].n + left === 10 && loose === s[0].n, `wire: a hard bump knocks ${s[0] && s[0].n} loose`);
  put(b, -14, 9); run(w, 1.2, () => put(a, -14, -9)); const p = w.props.find(q => q.kind === 'spark'); put(b, p.x, p.z); run(w, .1); ok(b.charge >= 1, 'wire: anyone can pick them up'); a.charge = 10; m.t = 9; put(b, -14, 9); put(a, 8, 0); run(w, 3); ok(a.charge === 0 && a.score === 18, 'wire: banked on the light'); m.t = 3.05; m.to = null; run(w, .2); const n = evs(w, 'spotNext')[0]; run(w, 3); ok(n && m.spot.x === n.x, 'wire: the light moves where it said');
}
{ // Magnet and shield on a puck
  const w = world('own', 2), p = w.m.puck, [a] = w.tubs, set = (x, z, vx) => Object.assign(p, { x, z, y: 0, vx: vx || 0, vz: 0, vy: 0 }); w.addProp; put(a, 0, 0); a.fx.magnet = 7; set(7, 0); run(w, 1.2); ok(Math.hypot(p.x - a.x, p.z - a.z) < 4, 'magnet: pulls the puck to the nose (' + Math.hypot(p.x - a.x, p.z - a.z).toFixed(1) + ' away)'); ok(w.m.own === 0, 'magnet: and it is yours');
  a.fx = {}; put(a, 0, 0); set(7, 0); const q = world('own', 2); put(q.tubs[0], 0, 0); Object.assign(q.m.puck, { x: 7, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }); run(q, 1.2); ok(near(q.m.puck.x, 7, .05), 'without one it stays put');
  a.fx = { shield: 7 }; w.events.length = 0; put(a, 0, 0); set(6, 0, -14); let v = 0; run(w, .6, () => { v = Math.max(v, p.vx); }); ok(v > 26 && evs(w, 'bat').length >= 1, 'shield: bats it away at ' + v.toFixed(0)); a.fx = {}; put(a, 0, 0); set(6, 0, -14); v = 0; run(w, .6, () => { v = Math.max(v, p.vx); }); ok(v < 26, 'and a plain bumper gives ' + v.toFixed(0)); a.fx = { magnet: .5 }; run(w, .7); ok(!(a.fx.magnet > 0), 'magnet: runs out');
}
{ // a magnet never drags the puck into the net its own car defends, even nosed right into it
  for (const [mode, arena] of [['hockey', 'barge'], ['ball', 'plaza']]) for (const team of [0, 1]) {
    const w = TT.createWorld({ arena, mode, seed: 5, items: false, seats: [{ team: 0 }, { team: 1 }] }); w.phase = 'play'; run(w, 2); w.events.length = 0; const p = w.m.puck || w.m.ball, t = w.tubs[team], s = team ? 1 : -1, line = mode === 'hockey' ? w.arena.rink.GX : Math.abs(w.m.nets[team].x);
    put(w.tubs[1 - team], 0, 8); t.fx.magnet = 7; Object.assign(p, { x: s * (line - 3), z: 3.2, y: mode === 'ball' ? 1.5 : 0, vx: 0, vz: 0, vy: 0 }); let far = 0; run(w, 3, () => { t.fx.magnet = 7; put(t, s * (line - 1.5), 0, 0, 0, team ? 0 : Math.PI); far = Math.max(far, p.x * s); });
    ok(w.m.goals[0] + w.m.goals[1] === 0 && line - far > (mode === 'ball' ? 1.4 : .5), `magnet: ${mode}, team ${team} facing its own net drags nothing in (closest ${(line - far).toFixed(1)} short)`);
  }
}
{ // Ducklings
  const w = world('ducks', 3), [a, b, c] = w.tubs, D = TT.modes.ducks; w.m.next = 1e9; w.props = []; put(a, -10, 0, 12); a.score = 5; run(w, 1.2, () => { a.input.x = 1; }); const p = D.trail(w, a, 0), q = D.trail(w, a, 4); ok(p[0] < a.x - 1.5 && q[0] < p[0] - 3 && near(q[1], a.z, .6), 'ducks: the line walks behind its car');
  w.addProp({ kind: 'duck', x: 10, z: 10, y: 0, vx: 0, vz: 0, vy: 0, r: .5, wait: 0, from: -1, a: 0, step() {} }); put(b, 10, 10); run(w, .05); ok(b.score === 1, 'ducks: drive over one and it is yours'); put(b, -14, 12);
  put(a, 0, 0); w.m.trail[0] = Array.from({ length: 60 }, (_, i) => [-i * .3, 0]); a.score = 5; const [x, z] = D.trail(w, a, 2); put(c, x, z); run(w, .05); ok(a.score <= 2 && a.score + c.score === 5, 'ducks: cut a line and take all behind the cut (' + a.score + ', ' + c.score + ')');
  a.score = 6; w.m.hurt[0] = -9; w.props = []; D.onHit(w, b, a, 30); ok(a.score < 6 && a.score >= 3 && w.props.length === 6 - a.score, 'ducks: a hard bump shakes some loose'); const n = a.score; D.onHit(w, b, a, 30); ok(a.score === n, 'ducks: not twice in a second');
  w.m.left = .02; w.props = []; b.score = 9; run(w, .1); ok(w.phase === 'over' && w.result[0].id === 1, 'ducks: the longest line wins');
}
{ // Cold Snap
  const w = world('frost', 4), [a, b, c, d] = w.tubs; put(a, 0, 0); put(b, 6, 0); put(c, -14, 9); put(d, 14, 9); TT.modes.frost.onHit(w, a, b, 6); ok(!b.ice, 'frost: a tap does nothing'); TT.modes.frost.onHit(w, a, b, 20); ok(b.ice > 5 && w.m.goals[0] === 1, 'frost: a hard hit freezes, for a point');
  b.vx = 8; b.input.z = 1; run(w, .8); ok(b.x > 9 && near(b.z, 0, .05), 'frost: a frozen car slides and cannot steer'); TT.modes.frost.onHit(w, d, b, 4); ok(!b.ice, 'frost: a team mate thaws it'); TT.modes.frost.onHit(w, a, b, 20); ok(!b.ice, 'frost: just thawed is safe for a moment');
  run(w, 3); put(b, 6, 0); put(d, 14, 9); TT.modes.frost.onHit(w, a, b, 20); TT.modes.frost.onHit(w, c, d, 20); const g = w.m.goals[0]; run(w, .05); ok(w.m.goals[0] === g + 3 && !b.ice && !d.ice, 'frost: the whole side frozen is a bonus and a fresh start'); run(w, 3); TT.modes.frost.onHit(w, a, b, 20); run(w, 8.2); ok(!b.ice, 'frost: and nobody stays frozen for ever');
}
{ // Plughole
  const w = world('plug', 3), [a, b] = w.tubs; run(w, 2.6); const h = w.m.hole; ok(!!h && evs(w, 'spot').length === 1, 'plug: the drain opens'); w.m.t = 9; h.k = 1; h.x = 0; h.z = 0; put(a, 6, 0); put(b, -14, 9); run(w, .5); ok(a.x < 5.9 && b.x === -14, 'plug: it pulls what is near and only that');
  put(a, 6.5, 0); run(w, 1, () => { a.input.x = 1; }); ok(a.x > 8, 'plug: and early on a car can drive out'); put(a, 1, 0); run(w, .1); ok(a.lives === 2 && a.state === 'wait' && evs(w, 'gulp').length === 1, 'plug: down it goes, a life gone'); a.lives = b.lives = 1; put(a, 1, 0); run(w, .05); put(b, 1, 0); run(w, .1); ok(w.phase === 'over' && w.result[0].id === 2 && w.result[1].id === 1, 'plug: last one left wins');
}
{ // Putters
  const w = world('putt', 2), m = w.m, [a, b] = w.tubs; run(w, 1); m.cup.x = 0; m.cup.z = 0; const p = m.balls[0]; Object.assign(p, { x: -6, z: 0, y: 0, vx: 0, vz: 0, vy: 0, sx: -6, sz: 0 }); Object.assign(m.balls[1], { x: 10, z: 10, y: 0, vx: 0, vz: 0 }); put(a, -9, 0, 12); run(w, 1.2); ok(a.score === 1 && evs(w, 'holed').length === 1, 'putt: knocked in for a point'); ok(Math.hypot(m.cup.x, m.cup.z) > 5, 'putt: then the cup moves');
  m.cup.x = 0; m.cup.z = 0; const q = m.balls[1]; Object.assign(q, { x: 1, z: 0, y: 0, vx: 4, vz: 0, sx: 15, sz: 0 }); run(w, .4); ok(b.score === 2, 'putt: a long one counts double'); run(w, 2); ok(m.balls[0] && m.balls[1], 'putt: the balls come back');
  m.cup.x = 0; m.cup.z = 0; Object.assign(m.balls[0], { x: -3, z: 0, y: 0, vx: 33, vz: 0 }); put(a, 14, 9); put(b, -14, 9); const s = a.score; run(w, .25); ok(a.score === s, 'putt: hit too hard it runs over the top');
}
{ // Cannonball
  const w = world('cannon', 3), m = w.m, [a, b] = w.tubs; run(w, .3); ok(w.props.filter(p => p.kind === 'shot').length === 3, 'cannon: three balls for three'); const p = w.props[0]; w.m.load = [false, false, false]; Object.assign(p, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, wait: 0 }); for (const q of w.props.slice(1)) Object.assign(q, { x: 14, z: -12, y: 0, vx: 0, vz: 0, wait: 9 }); put(a, 0, 0); put(b, 9, 0); run(w, .05); ok(m.load[0], 'cannon: drive over a ball to load it');
  a.input.boost = false; run(w, .05); a.input.boost = true; run(w, .4); const e = w.events.map(q => q.t); ok(e.includes('fire') && a.score === 1 && b.vx > 8, 'cannon: boost fires, a hit is a point and sends them off'); ok(!m.load[0], 'cannon: one ball, one shot'); w.events.length = 0; a.input.boost = false; put(b, -14, 9); put(a, 0, 0); run(w, 4); const q = w.props.find(x => x.kind === 'shot'); ok(q && !q.hot, 'cannon: a spent ball can be picked up again');
}
{ // Anvils
  const w = world('anvils', 3), m = w.m, [a, b, c] = w.tubs; m.next = 1e9; m.list = [{ x: 0, z: 0, r: 1.75, t: 1, of: 1, id: 0 }]; put(a, 0, 0); put(b, 3.5, 0); run(w, .9); ok(a.lives === 3, 'anvils: the shadow does no harm'); run(w, .2); ok(a.lives === 2 && a.state === 'wait' && b.lives === 3 && b.vx > 4, 'anvils: under it is a life, beside it a shove');
  put(b, -3, 0, 14); run(w, .4); ok(b.x < -.5, 'anvils: a landed one is in the way'); run(w, 2); ok(!m.list.length, 'anvils: and then it is gone'); a.lives = c.lives = 1; for (const t of [a, c]) { put(t, 0, 0); m.list = [{ x: 0, z: 0, r: 1.75, t: .01, of: 1, id: 0 }]; run(w, .05); } ok(w.phase === 'over' && w.result[0].id === 1 && w.result[1].id === 2, 'anvils: last one left wins');
}
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
