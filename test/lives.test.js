// How many splashes a deck has: the picked number, the one-life games, and the fall schedule that follows it. node test/lives.test.js
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js'); load('saws.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
const dt = TT.CONFIG.step; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const world = (mode, n, o) => { const w = TT.createWorld(Object.assign({ arena: 'slab', mode, seed: 5, items: false, seats: Array.from({ length: n || 8 }, (_, i) => ({ bot: i % 3 })) }, o)); w.phase = 'play'; w.phaseT = 0; return w; }; // no countdown, so w.clock is the round clock right away
const run = (w, s, f) => { for (let i = 0; i < Math.round(s / dt) && w.phase !== 'over'; i++) { if (f) f(); TT.step(w, dt); w.events.length = 0; } };

{ // the deck's own number, and the number the menu hands it
  const w = world('overboard'); ok(w.tubs.every(t => t.lives === 5) && TT.modes.overboard.lives === 5, 'overboard: five splashes by default');
  const q = world('overboard', 8, { lives: 1 });
  ok(q.mode.lives === 1 && q.tubs.every(t => t.lives === 1), 'overboard with lives 1: every car has one splash');
  run(q, .2); const t = q.tubs[0]; t.x = 200; t.z = 200; run(q, 2.5);
  ok(t.state === 'out' && q.tubs.filter(o => o.state === 'out').length === 1, 'overboard with lives 1: one dip and it is out for the round');
  const h = world('hockey', 4, { lives: 3 }); ok(h.mode.lives === undefined && h.tubs.every(t => t.lives === undefined), 'hockey: opts.lives changes nothing');
  ok(TT.modes.overboard.lives === 5, 'the overboard table still reads 5 after all that');
}
{ // Knock Off: one life, and a floor that holds until the 25th second
  const w = world('knockoff', 8, { lives: 5 });
  ok(TT.modes.knockoff.lives === 1 && w.mode.lives === 1 && w.tubs.every(t => t.lives === 1), 'knockoff: one life, and opts.lives is ignored');
  ok(w.m.next === 25, 'knockoff: the deck first gives way at 25s');
  const hatches = [...w.cells.values()].filter(c => c.state === 'ok').length;
  let dropped = 0;
  run(w, 24.5, () => { if (w.clock > 25) dropped++; });
  ok(dropped === 0 && [...w.cells.values()].filter(c => c.state === 'ok').length === hatches, 'no hatch has begun to fall before 25s');
  run(w, 1.5); // the first fall is a shake, so it is still seen at 26s
  ok(w.m.next < .3 && [...w.cells.values()].some(c => c.state === 'shake'), 'and the deck gives way just after it');
}
{ // every bot match of knockoff comes to an end
  let slow = 0;
  for (const seed of [2, 17, 23, 41, 57, 71]) { const w = world('knockoff', 8, { seed }); run(w, 300); ok(w.phase === 'over', 'knockoff seed ' + seed + ': the match ends at ' + w.t.toFixed(0) + 's, round ' + w.round); slow += w.t; }
  ok(slow / 6 < 300, 'the six matches take ' + (slow / 6).toFixed(0) + 's on average');
}
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
