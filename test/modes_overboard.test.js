// Overboard edge cases: late comebacks land safely, and a round always ends. node test/modes_overboard.test.js
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
const dt = TT.CONFIG.step; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const run = (w, s, f) => { for (let i = 0; i < s / dt && w.phase !== 'over'; i++) { TT.step(w, dt); if (f) f(); w.events.length = 0; } };
const world = (arena, seed, n) => TT.createWorld({ arena, mode: 'overboard', seed, items: false, seats: Array.from({ length: n || 8 }, (_, i) => ({ bot: i % 3 })) });

for (const arena of Object.keys(TT.arenas).filter(a => TT.fits(TT.modes.overboard, TT.arenas[a]) && (!process.argv[2] || process.argv.includes(a)))) {
  // 1. Late comebacks: every respawn from 25s until the last of the deck goes at 70s lands on a solid hatch and still has deck under it 1.5s later.
  let backs = 0, badLand = 0;
  for (const seed of [3, 11, 19, 27, 35, 43, 51, 59]) {
    const w = world(arena, seed); run(w, 3.1); const was = w.tubs.map(t => t.state), watch = [];
    run(w, 80, () => {
      w.tubs.forEach((t, i) => {
        if (was[i] === 'wait' && t.state === 'drive' && w.clock > 25 && w.clock < 70) watch.push({ t, at: w.t });
        was[i] = t.state;
      });
      for (let k = watch.length - 1; k >= 0; k--) {
        const q = watch[k], age = w.t - q.at;
        if (age > dt * 1.5 && age < dt * 2.5) { const c = q.c = w.cellAt(q.t.x, q.t.z); if (!c || c.state !== 'ok') badLand++; backs++; }
        if (age >= 1.5) { if (!q.c || q.c.state === 'gone') badLand++; watch.splice(k, 1); }
      }
    });
  }
  ok(badLand === 0, arena + ': ' + backs + ' late comebacks all land on solid deck with 1.5s to drive off (' + badLand + ' bad)');

  // 2. The last two lose their final life in the same instant.
  { const w = world(arena, 5, 3); run(w, 3.1); w.tubs[0].state = 'out'; w.m.out.push(0);
    [w.tubs[1], w.tubs[2]].forEach((t, i) => Object.assign(t, { lives: 1, x: 300 + i * 4, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }));
    run(w, 1.5); ok(w.phase === 'roundEnd' || w.phase === 'over', arena + ': both last tubs splash together, round still ends (' + w.phase + ')'); }

  // 3. No hatches left while tubs still have lives.
  { const w = world(arena, 9, 4); run(w, 3.1); for (const c of w.cells.values()) c.state = 'gone';
    let t0 = w.t; run(w, 12, () => { if (w.phase !== 'play' && t0 >= 0) { t0 = -(w.t - t0); } });
    ok(t0 < 0, arena + ': deck gone with lives left, round ends in ' + (-t0).toFixed(1) + 's'); }
}
process.exit(bad ? 1 : 0);
