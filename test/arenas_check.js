// Arena checks: node test/arenas_check.js [arena]
// 1) closed rim, bots only, 90 s: nobody escapes, nobody sticks, hazards fire.
// 2) Overboard, many seeds: round length and which spawn slot goes out first (fairness).
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js');
const load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('bots.js'); if (fs.existsSync(path.join(J, 'items.js'))) load('items.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
TT.mode({ id: 'shut', name: 'shut', teams: false, openEdge: false, init() {}, step() {} });
let bad = 0;
for (const arena of Object.values(TT.arenas)) {
  if (process.argv[2] && process.argv[2] !== arena.id) continue;
  const A = arena, cells = (() => { let n = 0; const R = A.size; for (let i = -R; i < R; i++) for (let k = -R; k < R; k++) if (A.has((i + .5) * 2, (k + .5) * 2)) n++; return n; })();
  let maxR = 0; { const R = A.size; for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { const x = i * TT.CELL, z = k * TT.CELL; if (A.has(x + .01 * Math.sign(-x || 1), z + .01 * Math.sign(-z || 1))) maxR = Math.max(maxR, Math.hypot(x, z)); } }
  // spawns: distinct, on deck, not inside walls
  const sp = []; let spErr = '';
  for (const n of [2, 3, 4, 8]) { const pts = Array.from({ length: n }, (_, i) => A.spawn(i, n, A.only ? i % 2 : i)); pts.forEach((p, i) => { if (!A.has(p.x, p.z)) spErr = 'spawn off deck ' + n + '/' + i; pts.forEach((q, j) => { if (j > i && Math.hypot(p.x - q.x, p.z - q.z) < 2.5) spErr = 'spawns overlap ' + n + ' ' + i + ',' + j; }); }); }
  // closed
  const w = TT.createWorld({ arena: A.id, mode: 'shut', seed: 3, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) });
  for (const s of w.walls) if (s.kind !== 'rail') for (const n of [2, 8]) for (let i = 0; i < n; i++) { const p = A.spawn(i, n, i), dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.z - s.z1) * dz) / L)) : 0; if (Math.hypot(p.x - s.x1 - dx * u, p.z - s.z1 - dz * u) < 1 + (s.r || .3)) spErr = 'spawn in wall ' + s.kind; }
  const ev = {}, still = w.tubs.map(() => 0); let worst = 0, falls = 0, dmax = 0;
  while (w.t < 90) {
    TT.step(w, TT.CONFIG.step);
    for (const e of w.events) { const k = e.t === 'arena' ? 'a:' + e.what : e.t; ev[k] = (ev[k] || 0) + 1; if (e.t === 'fall') falls++; } w.events.length = 0;
    w.tubs.forEach((t, i) => { const mv = w.phase !== 'play' || t.state !== 'drive' || Math.hypot(t.vx, t.vz) > .3; still[i] = mv ? 0 : still[i] + TT.CONFIG.step; worst = Math.max(worst, still[i]); });
    if (A.danger && w.phase === 'play') for (let q = 0; q < 4; q++) dmax = Math.max(dmax, A.danger(w, (q - 1.5) * 5, (q % 2) * 6 - 3));
  }
  // overboard fairness
  const place = Array(8).fill(0), lens = []; let rounds = 0;
  for (let seed = +(process.env.S0 || 1); seed < +(process.env.S0 || 1) + (A.only && !A.only.includes('overboard') ? 0 : 30); seed++) {
    const o = TT.createWorld({ arena: A.id, mode: 'overboard', seed, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: 1 })) });
    let order = 0, rs = 0;
    while (o.phase !== 'over' && o.t < 900) { TT.step(o, TT.CONFIG.step); for (const e of o.events) { if (e.t === 'splash' && o.tubs[e.id].state === 'out') place[e.id] += order++; if (e.t === 'go') rs = o.t; if (e.t === 'roundEnd' || e.t === 'over') { lens.push(o.t - rs); rounds++; o.tubs.forEach(t => { if (t.state !== 'out') place[t.id] += 7; }); order = 0; } } o.events.length = 0; }
  }
  const err = spErr || (falls && !(A.plain && A.plain.pits) ? 'fell from closed deck x' + falls : '') || (worst > 6 ? 'stuck ' + worst.toFixed(1) : '') || (cells < 120 ? 'only ' + cells + ' hatches' : '') || (!A.frame && maxR > 30 ? 'radius ' + maxR.toFixed(1) : '');
  if (err) bad++;
  lens.sort((a, b) => a - b);
  console.log((err ? 'FAIL ' + err : 'ok  '), A.id, 'hatches', cells, 'radius', maxR.toFixed(1), 'still', worst.toFixed(1) + 's', 'danger', dmax.toFixed(2), JSON.stringify(ev));
  if (A.only && !A.only.includes('overboard')) continue; // the fairness count below is Overboard's
  console.log('     overboard rounds', rounds, 'median', lens[lens.length >> 1].toFixed(0) + 's', 'min', lens[0].toFixed(0), 'max', lens[lens.length - 1].toFixed(0), 'average place by slot (0 first out, 7 winner)', place.map(p => (p / rounds).toFixed(1)).join(' '));
}
process.exit(bad ? 1 : 0);
