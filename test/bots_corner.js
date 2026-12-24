// Do bots get stuck in corners and drown there? node test/bots_corner.js [arena] [seeds=20] [skill]
// Overboard, 8 bots (or BOTS=n) of one skill, first round of each seed. JS=<dir> loads another copy of public/js, to compare before and after.
// Every fall is one of: knocked (a rival hit it in the last 2.5s), end (the last hatches are being pulled, nowhere left to go),
// or passive (nobody hit it): dropped (the hatch under it had just gone) or drove (it left the deck by itself).
// pocket: share of driving time spent inside a 3 unit circle for 3s or more, beside a static wall, with no hit given or taken in that time.
// shut: share of driving time during which a cliff or a gap in the deck has stood between the bot and the middle for 4s or more, bumped or not;
// "lost shut" counts the lives lost in that state, whoever caused them (bots piled up in a corner knock each other about, so knocked alone hides it).
// sealed: the bot's hatch is still up but no way over sound deck and round the cliffs leads back to the largest piece. "back sealed": comebacks landed there.
// Last, a directed test on Lighthouse Rock: one bot alone in each corner between the ramps, with a parked rival on top; seconds until it is up there.
// loiter: the pocket figure without the wall. 
const fs = require('fs'), path = require('path'), J = process.env.JS || path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
for (const f of require('fs').readdirSync(__dirname + '/old')) require(__dirname + '/old/' + f); // bare floors these scenes are set on
const [, , only, N = '20', sk] = process.argv, dt = TT.CONFIG.step, EVERY = 12, WIN = Math.round(3 / (dt * EVERY)), END = 56;
for (const arena of Object.values(TT.arenas)) {
  if (!TT.fits(TT.modes.overboard, arena) || (only && only !== 'all' && only !== arena.id)) continue;
  for (const bot of sk ? [+sk] : [0, 1, 2]) {
    const n = { knocked: 0, end: 0, dropped: 0, drove: 0 }, spots = {}; let drive = 0, pocket = 0, loiter = 0, outside = 0, hits = 0, len = 0, steps = 0; const t0 = process.hrtime.bigint();
    let longest = 0, shut = 0, lostShut = 0, worstShut = 0, sealedLost = 0, backs = 0, backSealed = 0;
    for (let seed = 1; seed <= +N; seed++) {
      const w = TT.createWorld({ arena: arena.id, mode: 'overboard', seed: seed * 101, seats: Array.from({ length: +(process.env.BOTS || 8) }, (_, i) => ({ name: 'B' + i, bot })) });
      const trail = w.tubs.map(() => []), lastHit = w.tubs.map(() => -9), dropAt = new Map(), run = w.tubs.map(() => 0), away = w.tubs.map(() => 0), sealed = w.tubs.map(() => false), was = w.tubs.map(t => t.state); let k = 0;
      while (w.phase !== 'roundEnd' && w.phase !== 'over' && w.t < 200) {
        TT.step(w, dt); steps++;
        for (const e of w.events) {
          if (e.t === 'hit') { hits++; lastHit[e.a] = lastHit[e.b] = w.t; }
          if (e.t === 'drop') dropAt.set(e.i + ',' + e.k, w.t);
          if (e.t === 'fall') {
            const t = w.tubs[e.id], c = w.cellAt(e.x, e.z), at = c ? dropAt.get(c.i + ',' + c.k) : null;
            const kind = w.t - t.lastHitT < 2.5 ? 'knocked' : w.clock > END ? 'end' : at != null && w.t - at < .15 ? 'dropped' : 'drove'; n[kind]++; if (away[e.id] >= 4) lostShut++; if (sealed[e.id]) sealedLost++; sealed[e.id] = false; away[e.id] = 0;
            if (kind === 'dropped' || kind === 'drove') { const q = (kind === 'drove' ? 'o ' : 'd ') + Math.round(Math.abs(e.x) / 4) * 4 + ',' + Math.round(Math.abs(e.z) / 4) * 4; spots[q] = (spots[q] || 0) + 1; }
          }
        }
        w.events.length = 0;
        if (w.phase !== 'play' || k++ % EVERY) continue;
        const main = biggest(w);
        w.tubs.forEach((t, i) => {
          if (was[i] === 'wait' && t.state === 'drive') { backs++; const c = w.cellAt(t.x, t.z); if (c && c.state === 'ok' && !main.has(c)) backSealed++; } was[i] = t.state;
          const tr = trail[i]; if (t.state !== 'drive' || t.y > .5) { tr.length = 0; run[i] = 0; if (t.state !== 'drive') away[i] = 0; return; }
          away[i] = cutOff(w, t) ? away[i] + dt * EVERY : 0; worstShut = Math.max(worstShut, away[i]); if (away[i] >= 4) shut++;
          drive++; tr.push([t.x, t.z]); if (tr.length > WIN) tr.shift();
          const c = w.cellAt(t.x, t.z); sealed[i] = !!c && c.state === 'ok' && !main.has(c); if (sealed[i]) outside++;
          if (tr.length < WIN || w.t - lastHit[i] < 3) { run[i] = 0; return; }
          let mx = 0, mz = 0; for (const p of tr) { mx += p[0] / WIN; mz += p[1] / WIN; }
          if (!tr.every(p => Math.hypot(p[0] - mx, p[1] - mz) < 3)) { run[i] = 0; return; }
          loiter++; run[i] += dt * EVERY; longest = Math.max(longest, 3 + run[i]); if (wall(w, mx, mz) < 3) pocket++;
        });
      }
      len += w.clock;
    }
    const lost = n.knocked + n.end + n.dropped + n.drove, ms = Number(process.hrtime.bigint() - t0) / 1e6, pc = (a, b) => (100 * a / b).toFixed(1) + '%';
    console.log(arena.id.padEnd(10), 'skill', bot, 'lost', lost, 'knocked', n.knocked, 'dropped', n.dropped, 'drove', n.drove, 'end', n.end, '| passive', pc(n.dropped + n.drove, lost), '| pocket', pc(pocket, drive), 'loiter', pc(loiter, drive), 'longest', longest.toFixed(1) + 's', '| shut', pc(shut, drive), 'worst', worstShut.toFixed(0) + 's lost shut', lostShut, '| sealed', pc(outside, drive), 'lost sealed', sealedLost, 'back sealed', backSealed + '/' + backs,
      '| hits/min', (hits / len * 60).toFixed(0), 'round', (len / +N).toFixed(0) + 's', 'us/step', (ms * 1000 / steps).toFixed(0));
    console.log('           passive spots (o drove off, d deck dropped, by |x|,|z|)', Object.entries(spots).sort((a, b) => b[1] - a[1]).slice(0, 7).map(e => e.join(' x')).join('  '));
  }
}
function wall(w, x, z) {
  let b = 1e9; for (const s of w.walls) { if (s.kind === 'boom') continue; const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz, u = L ? TT.clamp(((x - s.x1) * dx + (z - s.z1) * dz) / L, 0, 1) : 0; b = Math.min(b, Math.hypot(x - s.x1 - dx * u, z - s.z1 - dz * u) - s.r); }
  return b;
}
// Neighbouring hatches with a cliff along the edge they share (or too near its end for a car to pass).
function cliffBetween(w, p, o) {
  const x = (p.x + o.x) / 2, z = (p.z + o.z) / 2;
  for (const s of w.walls) if (s.kind === 'cliff') { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, u = TT.clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - s.x1 - dx * u, z - s.z1 - dz * u) < s.r) return true; }
  return false;
}
// Is the straight line from this bot to the middle of the deck cut by a cliff or by missing deck?
function cutOff(w, t) {
  const d = Math.hypot(t.x - w.m.cx, t.z - w.m.cz), n = Math.ceil(d / .5);
  for (let j = 1; j < n; j++) {
    const x = t.x + (w.m.cx - t.x) * j / n, z = t.z + (w.m.cz - t.z) * j / n, c = w.cellAt(x, z); if (!c || c.state === 'gone') return true;
    for (const s of w.walls) if (s.kind === 'cliff') { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, u = TT.clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - s.x1 - dx * u, z - s.z1 - dz * u) < s.r) return true; }
  }
  return false;
}
// The largest connected piece of sound deck, as a set of hatches.
function biggest(w) {
  const seen = new Set(); let best = new Set();
  for (const c of w.cells.values()) {
    if (c.state !== 'ok' || seen.has(c)) continue; const got = new Set([c]), q = [c]; seen.add(c);
    while (q.length) { const p = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = w.cells.get((p.i + a) + ',' + (p.k + b)); if (o && o.state === 'ok' && !seen.has(o) && !cliffBetween(w, p, o)) { seen.add(o); got.add(o); q.push(o); } } }
    if (got.size > best.size) best = got;
  }
  return best;
}
if (!only || only === 'all' || only === 'lighthouse') for (const bot of sk ? [+sk] : [0, 1, 2]) {
  const out = []; let never = 0;
  for (let seed = 1; seed <= 6; seed++) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const [x, z] of [[5.5, 5.5], [8, 5.5]]) {
    const w = TT.createWorld({ arena: 'lighthouse', mode: 'overboard', seed: seed * 7, items: false, seats: [{ name: 'B', bot }, { name: 'P', bot: null }] }), [t, p] = w.tubs;
    while (w.phase !== 'play') TT.step(w, dt);
    Object.assign(t, { x: sx * x, z: sz * z, vx: 0, vz: 0, a: 0 }); let took = -1; const at = w.t;
    while (w.t - at < 15) { Object.assign(p, { x: -sx * 2, z: -sz * 2, vx: 0, vz: 0, y: 0, state: 'drive' }); TT.step(w, dt); w.events.length = 0; if (t.state !== 'drive') break; if (Math.abs(t.x) < 6 && Math.abs(t.z) < 4) { took = w.t - at; break; } }
    if (took < 0) never++; else out.push(took);
  }
  out.sort((a, b) => a - b); console.log('corner to top, skill', bot, 'made it', out.length + '/' + (out.length + never), out.length ? 'median ' + out[out.length >> 1].toFixed(1) + 's slowest ' + out[out.length - 1].toFixed(1) + 's' : '');
}
