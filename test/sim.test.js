// Runs every mode in every arena it supports, bots only, at two frame rates.
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js');
const load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('bots.js'); if (fs.existsSync(path.join(J, 'items.js'))) load('items.js'); load('saws.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
let bad = 0;
for (const mode of Object.values(TT.modes)) for (const arena of Object.values(TT.arenas)) {
  if (!TT.fits(mode, arena)) continue;
  if (process.argv[2] && process.argv[2] !== mode.id || process.argv[3] && !process.argv[3].split(',').includes(arena.id)) continue; // node test/sim.test.js [mode] [arena,arena]: slices run side by side; HZ=120 keeps to one frame rate, RIDE=bumper drives the bumper cars
  for (const teams of mode.either ? [false, true] : [false]) for (const hz of process.env.HZ ? [+process.env.HZ] : [60, 120]) {
    const w = TT.createWorld({ arena: arena.id, mode: mode.id, seed: 7 + hz, teams, ride: process.env.RIDE, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) });
    const n = {}; let still = w.tubs.map(() => 0), worst = 0, acc = 0, err = '';
    while (w.phase !== 'over' && w.t < 900 && !err) {
      acc += 1 / hz; while (acc >= TT.CONFIG.step - 1e-9) { TT.step(w, TT.CONFIG.step); acc -= TT.CONFIG.step; }
      for (const e of w.events) n[e.t] = (n[e.t] || 0) + 1; w.events.length = 0;
      w.tubs.forEach((t, i) => { if (![t.x, t.z, t.y, t.vx, t.vz, t.a].every(Number.isFinite)) err = 'NaN tub ' + i; const mv = w.phase !== 'play' || t.state !== 'drive' || t.ice > 0 || Math.hypot(t.vx, t.vz) > .3; still[i] = mv ? 0 : still[i] + 1 / hz; worst = Math.max(worst, still[i]); });
    }
    if (w.phase !== 'over') err = err || 'never ended'; if (worst > 6) err = err || 'stuck ' + worst.toFixed(1) + 's';
    if (err) bad++;
    console.log((err ? 'FAIL ' + err : 'ok  '), mode.id, arena.id, teams ? 'teams' : '', hz + 'hz', 't=' + w.t.toFixed(0) + 's', JSON.stringify({ rounds: w.round, hit: n.hit, ko: n.ko, goal: n.goal, splash: n.splash, use: n.use }));
  }
}
process.exit(bad ? 1 : 0);
