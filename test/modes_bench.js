// Hard bots against easy ones, seeded: node test/modes_bench.js <mode> [matches=40] [arena]
// Free-for-all: 4 hard and 4 easy, seats alternating by seed. Team modes: a hard team against an easy team, sides swapped by seed.
// Prints win share and mean place per skill, match length, round lengths (Overboard), events, and pickups collected with a fake item.
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); if (fs.existsSync(path.join(J, 'items.js'))) load('items.js'); load('bots.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
TT.item({ id: 'fake', name: 'Fake', weight: 0, use() {} });
const [, , mode = 'overboard', N = '40', only] = process.argv, M = TT.modes[mode], dt = TT.CONFIG.step;
const arenas = Object.values(TT.arenas).filter(a => TT.fits(M, a) && (!only || a.id === only));
const win = [0, 0, 0], place = [0, 0, 0], cnt = [0, 0, 0], lens = [], rounds = [], ev = {}; let never = 0, worstStill = 0;
for (let s = 0; s < +N; s++) {
  const arena = arenas[s % arenas.length].id, flip = s % 2;
  const seats = Array.from({ length: 8 }, (_, i) => M.teams ? { name: 'B' + i, bot: (i % 2) ^ flip ? 0 : 2, team: i % 2 } : { name: 'B' + i, bot: (i % 2) ^ flip ? 0 : 2 });
  const w = TT.createWorld({ arena, mode, seed: 1000 + s * 77, seats });
  let rs = 0, still = w.tubs.map(() => 0);
  while (w.phase !== 'over' && w.t < 900) {
    TT.step(w, dt);
    for (const e of w.events) { ev[e.t] = (ev[e.t] || 0) + 1; if (e.t === 'go') rs = w.t; if (e.t === 'roundEnd' || e.t === 'over') rounds.push(w.t - rs); }
    w.events.length = 0;
    w.tubs.forEach((t, i) => { still[i] = w.phase !== 'play' || t.state !== 'drive' || Math.hypot(t.vx, t.vz) > .3 ? 0 : still[i] + dt; worstStill = Math.max(worstStill, still[i]); });
  }
  if (w.phase !== 'over') { never++; continue; }
  lens.push(w.t);
  const r = w.result, top = r[0];
  if (M.teams) { const tied = r.some(e => e.team !== top.team && e.value === top.value); if (!tied) win[w.tubs[top.id].bot]++; }
  else { const tied = r[1].value === top.value; if (!tied) win[w.tubs[top.id].bot]++; }
  r.forEach((e, k) => { const b = w.tubs[e.id].bot; place[b] += k + 1; cnt[b]++; });
}
const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
console.log(mode, arenas.map(a => a.id).join(','), 'matches', N, never ? 'NEVER ENDED ' + never : '');
console.log('  wins  hard', win[2], ' easy', win[0], ' ties', N - never - win[0] - win[2]);
if (!M.teams) console.log('  mean place  hard', (place[2] / cnt[2]).toFixed(2), ' easy', (place[0] / cnt[0]).toFixed(2));
console.log('  match length', avg(lens) + 's', mode === 'overboard' ? ' round length ' + avg(rounds) + 's (min ' + Math.min(...rounds).toFixed(0) + ', max ' + Math.max(...rounds).toFixed(0) + ')' : '', ' longest still', worstStill.toFixed(1) + 's');
console.log('  events', JSON.stringify(ev));
// Fake pickups: bots without an item should detour to one close by.
{
  const w = TT.createWorld({ arena: arenas[0].id, mode, seed: 5, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) }); let got = 0;
  while (w.t < 43) {
    TT.step(w, dt);
    if (w.phase === 'play' && w.props.filter(p => p.kind === 'pickup').length < 3) { const c = TT.kit.spot(w); if (c) w.addProp({ kind: 'pickup', x: c.x, z: c.z }); }
    for (const p of w.props) if (p.kind === 'pickup' && !p.dead) for (const t of w.tubs) if (!t.item && t.state === 'drive' && Math.hypot(t.x - p.x, t.z - p.z) < 1.6) { p.dead = true; t.item = 'fake'; t.itemT = w.t; got++; break; }
    for (const t of w.tubs) if (t.item === 'fake' && w.t - t.itemT > 6) t.item = null;
    w.events.length = 0;
  }
  console.log('  fake pickups collected in 40s:', got);
}
