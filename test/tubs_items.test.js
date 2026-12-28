// Item tests: each item's effect and its ending, pickups, the trailing bias and no stunlock.  node test/tubs_items.test.js
const path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js'); load('../../test/old/carousel.js'); load('modes/overboard.js'); load('../../test/old/barge.js'); load('modes/hockey.js');
const DT = TT.CONFIG.step, IT = TT.ITEM, SZ = TT.PHYS.size, near = (a, b) => Math.abs(a - b) < 1e-9;
let bad = 0; const ok = (c, msg) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + msg); };

function world(n, items) {
  const w = TT.createWorld({ arena: 'carousel', mode: 'overboard', seed: 3, items: !!items, seats: Array.from({ length: n }, (_, i) => ({ name: 'T' + i })) });
  w.phase = 'play'; w.phaseT = 0; w.m.next = 1e9; w.a.want = 0; w.walls = []; // no falling hatches, no spin, no hub
  w.tubs.forEach((t, i) => Object.assign(t, { x: -6 + i * 4, z: 0, a: 0, vx: 0, vz: 0, safe: 0, input: { x: 0, z: 0, boost: false, item: false } }));
  return w;
}
const run = (w, s, each) => { for (let i = 0; i < Math.round(s / DT); i++) { TT.step(w, DT); if (each) each(); } };
const evs = w => { const e = w.events.slice(); w.events.length = 0; return e; };
function use(w, t, id) { t.item = id; t.input.item = true; run(w, DT); t.input.item = false; run(w, DT); }
function pit(w, x0, x1) { for (const c of w.cells.values()) if (c.x > x0 && c.x < x1) c.state = 'gone'; }

{ // Anchor
  const w = world(3), [a, h, b] = w.tubs; Object.assign(a, { x: 0 }); Object.assign(h, { x: -6, vx: 14 }); Object.assign(b, { x: 8, z: 9 });
  use(w, a, 'anchor'); ok(a.fx.anchor > 0 && a.mass === IT.anchor.mass, 'anchor: heavy while active (mass ' + a.mass + ')');
  Object.assign(h, { x: -5.4, z: 0, vx: 14, vz: 0 }); Object.assign(a, { x: 0, z: 0, vx: 0, vz: 0 }); run(w, .3); const heavy = Math.hypot(a.vx, a.vz);
  const w2 = world(3), [a2, h2, b2] = w2.tubs; Object.assign(b2, { x: 8, z: 9 }); Object.assign(a2, { x: 0 }); Object.assign(h2, { x: -5.4, vx: 14 }); run(w2, .3); const light = Math.hypot(a2.vx, a2.vz);
  ok(heavy < light * .6, 'anchor: a ram moves it less (' + heavy.toFixed(1) + ' vs ' + light.toFixed(1) + ')');
  run(w, IT.anchor.time); ok(!a.fx.anchor && a.mass === 1, 'anchor: ends, mass back to 1');
  use(w, a, 'anchor'); Object.assign(a, { x: 60, z: 0 }); run(w, 1.2); ok((a.state === 'out' || a.state === 'wait') && a.mass === 1 && a.r === SZ, 'anchor: falling out restores mass');
}
{ // Foghorn
  const w = world(4), [h, n1, n2, far] = w.tubs; Object.assign(h, { x: 0 }); Object.assign(n1, { x: 3 }); Object.assign(n2, { x: 0, z: -5 }); Object.assign(far, { x: -12, z: 0 });
  use(w, h, 'foghorn'); const e = evs(w);
  ok(e.some(x => x.t === 'horn'), 'foghorn: sounds');
  ok(n1.vx > 6 && n2.vz < -4 && Math.hypot(far.vx, far.vz) < .5, 'foghorn: shoves the near ones outward, not the far one');
  ok(n1.stun <= IT.horn.stun + 1e-9 && n1.lastHit === h.id, 'foghorn: short stun, credits the horn');
  const v0 = n1.vx; Object.assign(n1, { x: 3, z: 0 }); use(w, h, 'foghorn'); ok(n1.vx < v0 + 2, 'foghorn: no second shove while hornproof');
  run(w, 2); ok(!n1.fx.hornproof && n1.stun === 0, 'foghorn: wears off');
}
{ // Kelp Net
  const w = world(2), [h, v] = w.tubs; Object.assign(h, { x: -4, z: 2 }); Object.assign(v, { x: 3, z: 2 });
  use(w, h, 'kelp'); run(w, .4); ok(v.fx.tangle > 0, 'kelp: thrown ahead, tangles the tub it hits');
  const turn = (w, v) => { Object.assign(v, { a: 0, vx: 0, vz: 0 }); v.input = { x: 0, z: 1, boost: false, item: false }; run(w, .25); v.input = { x: 0, z: 0, boost: false, item: false }; return Math.abs(v.a); };
  const tangledTurn = turn(w, v);
  run(w, IT.kelp.tangle); ok(!v.fx.tangle, 'kelp: tangle ends after ' + IT.kelp.tangle + 's');
  const freeTurn = turn(w, v);
  ok(tangledTurn < freeTurn * .6, 'kelp: steering slowed while tangled (' + tangledTurn.toFixed(2) + ' vs ' + freeTurn.toFixed(2) + ' rad)');
  v.input = { x: 0, z: 0, boost: false, item: false };
  const w2 = world(2), [h2, v2] = w2.tubs; Object.assign(h2, { x: -4, z: 2 }); Object.assign(v2, { x: 3, z: 2 });
  use(w2, h2, 'kelp'); run(w2, .4); evs(w2); v2.fx.tangle = 0; delete v2.fx.tangle; Object.assign(h2, { x: -4, z: 2, a: 0 }); use(w2, h2, 'kelp'); run(w2, .4);
  ok(!v2.fx.tangle && evs(w2).some(e => e.t === 'tear'), 'kelp: a fresh escapee tears the next net (no stunlock)');
  const w3 = world(2), [h3, o3] = w3.tubs; Object.assign(h3, { x: -10, z: 4, a: 0 }); Object.assign(o3, { x: 0, z: -10 });
  use(w3, h3, 'kelp'); run(w3, 1); const net = w3.props.find(p => p.kind === 'kelp');
  ok(net && net.fly === 0, 'kelp: a miss settles on the deck at ' + (net ? net.x.toFixed(1) : '?'));
  run(w3, IT.kelp.life + .2); ok(!w3.props.some(p => p.kind === 'kelp'), 'kelp: a settled net rots away');
  const w4 = world(2), [h4] = w4.tubs; Object.assign(h4, { x: -10, z: 4, a: 0 }); pit(w4, -2, 20); use(w4, h4, 'kelp'); run(w4, 1);
  ok(!w4.props.some(p => p.kind === 'kelp'), 'kelp: a net over open water sinks');
}
{ // Bubble
  const w = world(2), [b, o] = w.tubs; Object.assign(b, { x: -6, z: 0 }); Object.assign(o, { x: -10, z: 8 }); pit(w, -2, 3);
  use(w, b, 'bubble'); ok(b.fx.float > 0 && near(b.r, SZ + IT.bubble.r - 1) && b.mass === IT.bubble.mass, 'bubble: floats, bigger and lighter');
  b.input = { x: 1, z: 0, boost: false, item: false }; let overGap = false; run(w, 1.4, () => { if (b.x > -1 && b.x < 2 && b.state === 'drive') overGap = true; });
  ok(overGap && b.state === 'drive', 'bubble: crosses a gap without falling (x ' + b.x.toFixed(1) + ')');
  b.input = { x: 0, z: 0, boost: false, item: false }; Object.assign(b, { x: TT.CELL / 2, z: 0, vx: 0, vz: 0 }); // the middle of the hole: nearer its rim the car would hang on
  let fell = false, outOk = null; run(w, IT.bubble.time + 1.5, () => { if (b.state === 'fall') fell = true; if ((b.state === 'out' || b.state === 'wait') && outOk === null) outOk = b.mass === 1 && near(b.r, SZ); });
  ok(fell, 'bubble: popping over a gap drops you');
  ok(outOk === true, 'bubble: size and mass restored after falling out');
  const w2 = world(2), [b2] = w2.tubs; use(w2, b2, 'bubble'); run(w2, IT.bubble.time + .1); ok(!b2.fx.float && near(b2.r, SZ) && b2.mass === 1, 'bubble: ends on deck, size back to 1');
}
{ // Soap Trail
  const w = world(2), [s, v] = w.tubs; Object.assign(s, { x: -12, z: 3 }); Object.assign(v, { x: -12, z: -6 });
  s.input = { x: 1, z: 0, boost: false, item: false }; use(w, s, 'soap'); run(w, IT.soap.time);
  const n = w.props.filter(p => p.kind === 'soap').length; ok(n >= 8, 'soap: leaves ' + n + ' patches behind');
  ok(!s.fx.soap, 'soap: its owner does not slip');
  const p = w.props.find(p => p.kind === 'soap'); Object.assign(v, { x: p.x, z: p.z, vx: 0, vz: 0 }); run(w, DT * 2); ok(v.fx.soap > 0, 'soap: a rival on a patch slips');
  s.input = { x: 0, z: 0, boost: false, item: false }; Object.assign(v, { x: -12, z: -9 });
  run(w, IT.soap.life + .5); ok(!w.props.some(p => p.kind === 'soap') && !v.fx.soap && !s.fx.soaping, 'soap: patches dry up and the slip ends');
}
{ // Spring Bumper
  const w = world(2), [s, v] = w.tubs; use(w, s, 'spring'); ok(s.fx.spring > 0, 'spring: armed');
  Object.assign(s, { x: -3, z: 0, vx: 14, vz: 0, a: 0 }); Object.assign(v, { x: 0, z: 0, vx: 0, vz: 0 }); evs(w); run(w, .15);
  const e = evs(w); ok(e.some(x => x.t === 'launch' && x.id === v.id) && v.fx.launched > 0 && !s.fx.spring, 'spring: next hit launches the victim, spring used up');
  let top = 0; run(w, .6, () => { top = Math.max(top, v.y); }); ok(top > .5, 'spring: victim flies (peak ' + top.toFixed(2) + ')');
  run(w, 1.5); ok(!v.fx.launched && !v.fx.springproof, 'spring: launch wears off');
  const w2 = world(2), [s2, v2] = w2.tubs; use(w2, s2, 'spring'); Object.assign(v2, { x: 0, z: 0 }); Object.assign(s2, { x: 3, z: 0, vx: 0 }); Object.assign(v2, { vx: 14 }); v2.x = .2; evs(w2); run(w2, .15);
  ok(evs(w2).some(x => x.t === 'launch' && x.id === v2.id), 'spring: also fires when the holder gets rammed');
  const w3 = world(2), [s3] = w3.tubs; use(w3, s3, 'spring'); run(w3, IT.spring.time + .1); ok(!s3.fx.spring, 'spring: unused spring runs out');
}
{ // Pickups and the trailing bias
  const w = TT.createWorld({ arena: 'carousel', mode: 'overboard', seed: 11, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: 1 })) });
  let spawned = 0, got = 0, badSpot = 0; while (w.t < 40 && w.phase !== 'over' && !(spawned > 3 && w.props.some(p => p.kind === 'pickup'))) { TT.step(w, DT); for (const e of evs(w)) { if (e.t === 'spawn') { spawned++; const c = w.cellAt(e.x, e.z); if (!c || c.state !== 'ok') badSpot++; } if (e.t === 'get') got++; } }
  ok(spawned > 3 && badSpot === 0, 'pickups: ' + spawned + ' spawned on solid hatches');
  const pk = w.props.find(p => p.kind === 'pickup'), t0 = w.tubs.find(t => t.state === 'drive');
  if (pk && t0) { t0.item = null; Object.assign(t0, { x: pk.x + .3, z: pk.z, vx: 0, vz: 0 }); evs(w); TT.step(w, DT); const g = evs(w).find(e => e.t === 'get'); ok(g && t0.item && TT.items[t0.item] && !w.props.includes(pk), 'pickups: driving over one fills the item slot (' + t0.item + ')'); }
  else ok(false, 'pickups: none left to collect');
  const w2 = TT.createWorld({ arena: 'carousel', mode: 'overboard', seed: 11, items: false, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: 1 })) });
  let any = 0; while (w2.t < 30) { TT.step(w2, DT); any += w2.props.filter(p => p.kind === 'pickup').length; w2.events.length = 0; } ok(any === 0, 'pickups: none when items are off');
  const w3 = world(4); w3.tubs.forEach((t, i) => t.wins = i < 3 ? 2 : 0); const pw = id => TT.items[id].power;
  const avg = t => { let s = 0; for (let i = 0; i < 4000; i++) s += pw(TT.itemRoll(w3, t)); return s / 4000; };
  const lead = avg(w3.tubs[0]), last = avg(w3.tubs[3]); ok(last > lead + .04 && last < lead + .3, 'pickups: trailing tub rolls stronger items a little more often (' + lead.toFixed(2) + ' -> ' + last.toFixed(2) + ')');
}
// Bots here also detour for pickups, so items fly often (the real bots.js gets the same).
const plain = TT.bot; TT.bot = (w, t, dt) => { const b = t.brain, due = (b.next || 0) - dt <= 0; plain(w, t, dt); if (!due || t.item || w.phase !== 'play') return;
    let pk = null, pd = 7; for (const p of w.props) if (p.kind === 'pickup') { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < pd) { pd = d; pk = p; } }
    if (pk) { const a = Math.atan2(pk.z - t.z, pk.x - t.x); t.input = Object.assign({}, t.input, { x: Math.cos(a), z: Math.sin(a) }); } };
{ // No stunlock across full bot matches with items
  let worst = 0;
  for (const seed of [5, 9, 21]) {
    const w = TT.createWorld({ arena: 'carousel', mode: 'overboard', seed, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) });
    const held = w.tubs.map(() => 0); let uses = 0;
    while (w.phase !== 'over' && w.t < 600) {
      TT.step(w, DT); for (const e of w.events) if (e.t === 'use') uses++; w.events.length = 0;
      w.tubs.forEach((t, i) => { held[i] = t.state === 'drive' && (t.stun > 0 || t.fx.tangle) ? held[i] + DT : 0; worst = Math.max(worst, held[i]); if (t.state === 'drive' && (t.mass > 3 || t.mass < .5 || t.r > SZ + .3)) worst = 99; });
    }
    ok(w.phase === 'over' && uses >= 4, 'match seed ' + seed + ': ended at ' + w.t.toFixed(0) + 's with ' + uses + ' items used');
  }
  ok(worst < 3.5, 'no stunlock: longest unbroken stun or tangle ' + worst.toFixed(2) + 's');
}
{ // Hockey on ice: no soap or bubble, pickups only inside the boards, nobody stuck in a goal mouth
  const R = TT.arenas.barge.rink; let rolled = {}, outside = 0, stuck = 0, uses = 0, spawns = 0, gotN = 0;
  for (const seed of [4, 8]) {
    const w = TT.createWorld({ arena: 'barge', mode: 'hockey', seed, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) });
    const still = w.tubs.map(() => 0);
    while (w.phase !== 'over' && w.t < 400) {
      TT.step(w, DT);
      for (const e of w.events) { if (e.t === 'use') uses++; if (e.t === 'get') { gotN++; rolled[e.item] = 1; } if (e.t === 'spawn') { spawns++; if (Math.abs(e.x) > R.L || Math.abs(e.z) > R.W) outside++; } } w.events.length = 0;
      w.tubs.forEach((t, i) => { if (Math.abs(t.x) > R.L + .2 || Math.abs(t.z) > R.W + .2) outside++; const mouth = Math.abs(t.x) > R.GX - 3 && Math.abs(t.z) < R.GOAL + 1; still[i] = mouth && Math.hypot(t.vx, t.vz) < .3 && w.phase === 'play' && t.fx.anchor ? still[i] + DT : 0; stuck = Math.max(stuck, still[i]); });
    }
  }
  ok(spawns > 5 && gotN > 3 && uses > 3, 'hockey: ' + spawns + ' pickups, ' + gotN + ' collected, ' + uses + ' used');
  ok(!rolled.soap && !rolled.bubble, 'hockey: no Soap Trail or Bubble on ice without gaps (' + Object.keys(rolled).join(', ') + ')');
  ok(outside === 0, 'hockey: no pickup or tub ever outside the boards');
  ok(stuck < 3, 'hockey: no anchored tub stuck in a goal mouth (longest ' + stuck.toFixed(1) + 's)');
}
TT.bot = plain;
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
