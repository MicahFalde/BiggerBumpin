// Bot driver, plus the small kit every mode shares (this file loads before the modes in the page and in the tests).
// A mode may supply botGoal(w,t) -> {x,z, ram?:bool, slow?:bool, avoid?:[{x,z,r}]}; without one, bots ram rivals.
// An arena may supply danger(w,x,z) -> 0..1 (how risky that spot is in the next second); bots steer round it.
(function (g) {
  const TT = g.TT, PI = Math.PI;

  // ---------- Mode kit ----------
  const K = TT.kit = {};
  // Timed matches: w.m.left counts down; at zero a unique leader wins, else the next point wins, however long that takes. Only a match of nothing but bots gives up and calls it level.
  K.clock = (w, secs) => { w.m.left = w.time || secs; w.m.sudden = false; w.m.extra = 0; };
  K.level = (w, key) => { const r = TT.rank(w, key); return r.some(e => e.team !== r[0].team && e.value === r[0].value); }; // level at the top after the last round: play one more
  K.tick = (w, dt, key, cap) => {
    const m = w.m; if (m.left > 0) { m.left = Math.max(0, m.left - dt); if (m.left > 0) return false; }
    const r = TT.rank(w, key), tied = r.some(e => e.team !== r[0].team && e.value === r[0].value);
    if (tied && (w.people || m.extra < (cap || 45))) { if (!m.sudden) { m.sudden = true; w.emit('sudden', {}); } m.extra += dt; return false; }
    TT.endMatch(w, r); return true;
  };
  K.wallDist = (w, x, z) => {
    let best = 1e9; const l = TT.wallsNear(w, x, z);
    for (const s of l.length ? l : w.walls) { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz, u = L ? TT.clamp(((x - s.x1) * dx + (z - s.z1) * dz) / L, 0, 1) : 0; best = Math.min(best, Math.hypot(x - s.x1 - dx * u, z - s.z1 - dz * u) - s.r); }
    return best;
  };
  // Open floor away from foes: the best of 16 headings, wary of walls, corners and the rim.
  K.flee = (w, t, foes) => {
    let best = null, bs = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = i * PI / 8, x = t.x + Math.cos(a) * 7, z = t.z + Math.sin(a) * 7; let s = 0;
      for (const q of [.4, .7, 1]) { const px = t.x + (x - t.x) * q, pz = t.z + (z - t.z) * q, c = w.cellAt(px, pz); if (!c || c.state !== 'ok') s -= 8; else if (K.wallDist(w, px, pz) < 1.6) s -= 5; for (const o of foes) s += Math.min(14, Math.hypot(px - o.x - (o.vx || 0) * .3, pz - o.z - (o.vz || 0) * .3)) / 3; }
      s -= Math.hypot(x, z) * .12; s += Math.cos(a - Math.atan2(t.vz || 0, t.vx || 0)) * .8; if (s > bs) { bs = s; best = { x, z, dash: true }; }
    }
    return best;
  };
  // A random solid hatch away from walls and the rim, passing ok(c).
  K.spot = (w, ok, room) => {
    const cells = [...w.cells.values()]; let last = null;
    for (let n = 0; n < 40; n++) {
      const c = cells[Math.floor(w.rnd() * cells.length)]; if (!c || c.state !== 'ok') continue; last = c;
      if (K.wallDist(w, c.x, c.z) < (room || 1.6)) continue;
      let rim = false; for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const o = w.cellAt(c.x + dx, c.z + dz); if (!o || o.state !== 'ok') rim = true; }
      if (rim || (ok && !ok(c))) continue; return c;
    }
    return last;
  };
  // Loose things on deck (pearls, the ball): gravity, bounce, rolling with the floor and its slope, walls, the sea.
  // p: {x,z,y,vx,vz,vy,r}; o: {fric, bounce, slope}. Sets p.lost when it sinks.
  K.roll = (w, p, dt, o) => {
    const f = w.floorAt(p.x, p.z);
    p.vy -= TT.PHYS.gravity * dt; p.y += p.vy * dt; p.ground = false;
    if (f && p.y <= 0 && p.y > -1.2) {
      p.y = 0; p.vy = p.vy < -3 ? -p.vy * o.bounce : 0; p.ground = true;
      const k = 1 - Math.exp(-o.fric * dt);
      p.vx += ((f.vx || 0) - p.vx) * k + (f.gx || 0) * dt * o.slope; p.vz += ((f.vz || 0) - p.vz) * k + (f.gz || 0) * dt * o.slope;
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    // Squeezed right through a wall by a car since the last step: back to the side it came from.
    const back = () => { if (p.was) for (const s of TT.wallsNear(w, p.x, p.z)) {
      if (s.vx != null || p.y > (s.hop || o.rail || 1.4) || (o.through && o.through.includes(s.kind))) continue; const ex = s.x2 - s.x1, ez = s.z2 - s.z1, mx = p.x - p.was[0], mz = p.z - p.was[1], den = mx * ez - mz * ex; if (Math.abs(den) < 1e-9) continue;
      const q = ((s.x1 - p.was[0]) * ez - (s.z1 - p.was[1]) * ex) / den, u = ((s.x1 - p.was[0]) * mz - (s.z1 - p.was[1]) * mx) / den;
      if (q > 0 && q <= 1 && u >= 0 && u <= 1) { p.x = p.was[0]; p.z = p.was[1]; const L = Math.hypot(ex, ez), nx = -ez / L, nz = ex / L, v = p.vx * nx + p.vz * nz; if (v * (mx * nx + mz * nz) > 0) { p.vx -= 1.4 * v * nx; p.vz -= 1.4 * v * nz; } break; }
    } }; back();
    for (const s of TT.wallsNear(w, p.x, p.z)) {
      if (p.y > (s.hop || o.rail || 1.4) || (o.through && o.through.includes(s.kind))) continue;
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz, u = L ? TT.clamp(((p.x - s.x1) * dx + (p.z - s.z1) * dz) / L, 0, 1) : 0;
      let nx = p.x - (s.x1 + dx * u), nz = p.z - (s.z1 + dz * u), d = Math.hypot(nx, nz); const need = p.r + s.r; if (d >= need) continue;
      if (d < 1e-6) { nx = 1; nz = 0; d = 1; } nx /= d; nz /= d; p.x += nx * (need - d); p.z += nz * (need - d);
      const vn = (p.vx - (s.vx || 0)) * nx + (p.vz - (s.vz || 0)) * nz;
      if (vn < 0) { p.vx -= (1 + o.wall) * vn * nx; p.vz -= (1 + o.wall) * vn * nz; p.hitWall = -vn; }
    }
    back(); // in a rounded corner one length of wall can push it through the next
    p.was = [p.x, p.z]; if (p.y < TT.PHYS.outDepth) p.lost = true;
  };
  // What a hit costs in health: [the car that was hit, the car that hit]. Hard hits cost far more than taps, a hit with the nose far more than a side swipe
  // (and hardly anything to the rammer), and one with boost on costs the most.
  K.crash = (att, vic, power) => {
    const n = Math.pow(Math.max(0, power - 5) / 10, 1.5) * 7 * (att.boosting ? 1.35 : 1), nose = Math.max(0, Math.cos(TT.angDiff(att.a, Math.atan2(vic.z - att.z, vic.x - att.x))));
    return [n * (.35 + .65 * nose), n * (.4 - .3 * nose)];
  };
  // Who to go for in Wreckers, where finishing cars off scores. Not for Scrap: there it only gets the hunter worn out first. Clever bots choose cars that are near, weak and not nose-on to them;
  // the rest go for the nearest.
  K.brawl = (w, t, S) => {
    const b = t.brain; if (S.wits < .5) return TT.botChase(w, t);
    let foe = null, bd = 1e9; for (const o of w.tubs) {
      if (o.state !== 'drive' || o.team === t.team || o.safe > .5) continue;
      const d = Math.hypot(o.x - t.x, o.z - t.z), nose = Math.cos(TT.angDiff(o.a, Math.atan2(t.z - o.z, t.x - o.x))), s = d - (100 - o.hp) * .07 * S.wits + nose * 2.5 * S.wits - (b.foe === o.id ? 2 : 0); if (s < bd) { bd = s; foe = o; }
    }
    return TT.botChase(w, t, foe && (o => o === foe));
  };
  // Take health off a car. True when that finished it (the mode decides what happens next).
  K.hurt = (w, t, n) => {
    if (t.state !== 'drive' || t.safe > 0 || w.phase !== 'play' || !(n >= .5)) return false; t.hp -= n; w.emit('hurt', { id: t.id, n, x: t.x, z: t.z }); if (t.hp > 0) return false;
    t.hp = 0; t.item = null; t.fx = {}; t.outs++; return true;
  };
  // Last car standing with lives: call lose() when something finishes a car off, last() every step. It is true once only one is left, and ends the match.
  K.lose = (w, t) => { t.outs++; t.item = null; t.fx = {}; t.boosting = false; if (--t.lives > 0) { t.state = 'wait'; t.wait = TT.PHYS.respawn; return true; } t.state = 'out'; w.m.gone.push(t.id); t.score = w.m.gone.length - 1; return false; };
  K.last = w => { const up = w.tubs.filter(t => t.state !== 'out'); if (up.length > 1) return false; for (const t of up) t.score = w.tubs.length - 1; TT.endMatch(w, TT.rank(w, t => (t.state === 'out' ? w.m.gone.indexOf(t.id) : 99))); return true; };
  // Goals for Beach Ball: the arena's, or two generated ones across the x axis.
  K.goals = w => {
    if (w.arena.goals) return w.arena.goals(w);
    const R = (w.arena.radius || w.arena.size * TT.CELL) - 2; return [{ x: -R, z: 0, w: 8, axis: 'x', made: true }, { x: R, z: 0, w: 8, axis: 'x', made: true }];
  };

  // ---------- Bots ----------
  // think: seconds between decisions, aim: heading noise, boost: appetite, look: how far ahead it reads drift and edges, wits: use of mode tactics and items, want: how far it will go for a power-up
  const SKILL = TT.BOT_SKILL = [
    { think: .42, aim: .7, boost: .15, look: .35, wits: 0, want: 8 },
    { think: .27, aim: .38, boost: .32, look: .65, wits: .4, want: 24 },
    { think: .14, aim: .14, boost: .7, look: 1, wits: .85, want: 48 },
    { think: .06, aim: .02, boost: 1, look: 1.1, wits: 1, want: 90, pro: true }]; // Expert: drives like a good player too, boosting on every straight, drifting the corners and going out of its way for power-ups
  const safe = (w, x, z) => { const c = w.cellAt(x, z); return !!c && c.state === 'ok'; };
  const holds = (w, x, z, s) => { const c = w.cellAt(x, z); return !!c && c.state === 'shake' && c.t > .25 + s * .5; }; // shaking, but up long enough to cross
  const danger = (w, x, z) => w.arena.danger ? w.arena.danger(w, x, z) || 0 : 0;
  const rivals = (w, t) => w.tubs.filter(o => o !== t && o.state === 'drive' && (!w.mode.teams || o.team !== t.team));
  const centre = w => w.m.cx != null ? { x: w.m.cx, z: w.m.cz } : { x: 0, z: 0 };

  // ---------- Routes ----------
  // A search over the hatch grid, so a bot can drive round a wall or a hole instead of straight at its goal.
  // N = w.nav holds typed arrays indexed by hatch: up (0 none, 1 sound, 2 shaking), link (which of 8 neighbours no wall cuts off), cost
  // (dearer beside a wall or a gap). Walls that move (they carry vx) are not part of it: while one stands still, bar holds the links it cuts,
  // and once it swings danger() covers it. Uses no random numbers.
  const DI = [1, 0, -1, 0, 1, -1, -1, 1], DK = [0, 1, 0, -1, 1, 1, -1, -1], CAR = 1, FAR = 1e9; // straight neighbours first, then diagonals
  const bins = Array.from({ length: 256 }, () => []); // distance buckets: every step costs less than 256
  function segDist(ax, az, bx, bz, s) { // between the way a-b and wall s
    const ux = bx - ax, uz = bz - az, vx = s.x2 - s.x1, vz = s.z2 - s.z1, px = s.x1 - ax, pz = s.z1 - az, den = ux * vz - uz * vx;
    if (Math.abs(den) > 1e-9) { const p = (px * vz - pz * vx) / den, q = (px * uz - pz * ux) / den; if (p >= 0 && p <= 1 && q >= 0 && q <= 1) return 0; }
    return Math.min(ptSeg(ax, az, s.x1, s.z1, s.x2, s.z2), ptSeg(bx, bz, s.x1, s.z1, s.x2, s.z2), ptSeg(s.x1, s.z1, ax, az, bx, bz), ptSeg(s.x2, s.z2, ax, az, bx, bz));
  }
  function ptSeg(x, z, x1, z1, x2, z2) { const dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz, u = L ? TT.clamp(((x - x1) * dx + (z - z1) * dz) / L, 0, 1) : 0; return Math.hypot(x - x1 - dx * u, z - z1 - dz * u); }
  function navOf(w) {
    let N = w.nav; if (N && N.at === w.t && N.round === w.round) return N;
    let sig = w.walls.length; for (const s of w.walls) if (s.vx == null) sig += s.x1 * 3 + s.z1 * 5 + s.x2 * 7 + s.z2 * 11;
    if (!N || N.round !== w.round || N.sig !== sig) N = w.nav = build(w, sig);
    N.at = w.t; let changed = N.ver === 0, rest = 0;
    for (const s of w.walls) if (s.vx != null && Math.abs(s.vx) + Math.abs(s.vz) < .01) rest += 1 + s.x1 * 3 + s.z1 * 5 + s.x2 * 7 + s.z2 * 11;
    if (rest !== N.rest) {
      N.rest = rest; changed = true; N.bar.fill(0); N.still = rest ? w.walls.filter(s => s.vx != null) : [];
      if (rest) for (const n of N.list) for (let d = 0; d < 8; d++) if (N.link[n] >> d & 1) { const c = N.cells[n], o = N.cells[n + N.step[d]]; if (N.still.some(s => segDist(c.x, c.z, o.x, o.z, s) < s.r + .3)) N.bar[n] |= 1 << d; }
    }
    for (const n of N.list) { const c = N.cells[n], u = c.state === 'ok' ? 1 : c.state === 'shake' ? 2 : 0; if (N.up[n] !== u) { N.up[n] = u; changed = true; } }
    if (changed) {
      N.ver++; N.need = null;
      for (const n of N.list) { let gap = 0; for (let d = 0; d < 4; d++) if (N.up[n + N.step[d]] !== 1) gap = 5; N.cost[n] = N.tight[n] + gap; }
    }
    return N;
  }
  function build(w, sig) {
    const R = w.arena.size + 1, S = R * 2, n = S * S, N = { round: w.round, sig, ver: 0, R, S, step: DI.map((d, i) => d * S + DK[i]), list: [], cells: Array(n).fill(null), up: new Uint8Array(n), link: new Uint8Array(n), cost: new Uint8Array(n), tight: new Uint8Array(n), bar: new Uint8Array(n), rest: 0, still: [], need: null };
    N.walls = w.walls.filter(s => s.vx == null && Math.abs(s.x1) < 900);
    for (const c of w.cells.values()) { const i = (c.i + R) * S + c.k + R; N.cells[i] = c; N.list.push(i); }
    const inWall = new Uint8Array(n);
    for (const i of N.list) { const c = N.cells[i]; let m = 9; for (const s of TT.wallsNear(w, c.x, c.z)) if (s.vx == null) m = Math.min(m, ptSeg(c.x, c.z, s.x1, s.z1, s.x2, s.z2) - s.r); inWall[i] = m < .3 ? 1 : 0; N.tight[i] = m < CAR + .2 ? 5 : 0; }
    for (const i of N.list) {
      if (inWall[i]) continue; const c = N.cells[i];
      for (let d = 0; d < 8; d++) {
        const j = i + N.step[d], o = N.cells[j]; if (!o || inWall[j]) continue;
        if (d > 3 && !(N.cells[i + DI[d] * S] && N.cells[i + DK[d]])) continue;
        let ok = true; for (const s of TT.wallsNear(w, c.x, c.z)) if (s.vx == null && segDist(c.x, c.z, o.x, o.z, s) < s.r + (d > 3 ? .8 : .3)) { ok = false; break; }
        if (ok) N.link[i] |= 1 << d;
      }
    }
    return N;
  }
  const hatch = (N, x, z) => { const i = Math.floor(x / TT.CELL) + N.R, k = Math.floor(z / TT.CELL) + N.R; return i < 1 || k < 1 || i >= N.S - 1 || k >= N.S - 1 ? -1 : i * N.S + k; };
  // The hatch a point can be reached from: its own, or the nearest neighbour no wall cuts off.
  function entry(N, x, z, any) {
    const o = hatch(N, x, z); if (o < 0) return -1; let best = -1, bd = 1e9;
    for (let e = -1; e < 8; e++) {
      const n = e < 0 ? o : o + N.step[e], c = N.cells[n]; if (!c || !N.link[n] || !(any || N.up[n] === 1)) continue;
      const d = Math.hypot(c.x - x, c.z - z) + (e < 0 ? -1 : 0) + (N.up[n] === 1 ? 0 : 1); if (d >= bd) continue;
      if (N.walls.some(s => segDist(x, z, c.x, c.z, s) < s.r)) continue; bd = d; best = n;
    }
    return best;
  }
  // Way costs from a bot to every hatch, kept until it changes hatch or the deck changes. A shaking hatch is a last resort. 5 is about one unit of driving.
  function flood(w, N, t) {
    const b = t.brain, from = entry(N, t.x, t.z, true); if (from < 0) return null;
    let F = b.way; if (F && F.from === from && F.ver === N.ver && F.nav === N) return F;
    if (!F || F.nav !== N) F = b.way = { nav: N, dist: new Int32Array(N.S * N.S), prev: new Int16Array(N.S * N.S), from: 0, ver: 0 };
    F.from = from; F.ver = N.ver; F.dist.fill(FAR); F.prev.fill(-1); F.dist[from] = 0; bins[0].push(from);
    for (let D = 0, left = 1; left > 0; D++) {
      const q = bins[D & 255];
      for (let h = 0; h < q.length; h++) {
        left--; const n = q[h]; if (F.dist[n] !== D) continue;
        for (let d = 0; d < 8; d++) {
          if (!((N.link[n] & ~N.bar[n]) >> d & 1)) continue; const m = n + N.step[d]; if (!N.up[m]) continue;
          if (d > 3 && (N.up[n + DI[d] * N.S] !== 1 || N.up[n + DK[d]] !== 1)) continue;
          const v = D + (d > 3 ? 14 : 10) + N.cost[m] + (N.up[m] === 2 ? 150 : 0);
          if (v < F.dist[m]) { F.dist[m] = v; F.prev[m] = n; bins[v & 255].push(m); left++; }
        }
      }
      q.length = 0;
    }
    return F;
  }
  // Can a car drive straight from a to b? Room for its body beside walls and holes; close to either end only the line itself counts.
  function clear(N, ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az); if (L < .01) return true; const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (const s of N.still.length ? N.walls.concat(N.still) : N.walls) {
      const far = s.r + CAR; if (Math.max(s.x1, s.x2) < Math.min(ax, bx) - far || Math.min(s.x1, s.x2) > Math.max(ax, bx) + far || Math.max(s.z1, s.z2) < Math.min(az, bz) - far || Math.min(s.z1, s.z2) > Math.max(az, bz) + far) continue;
      const d = segDist(ax, az, bx, bz, s); if (d >= far) continue;
      if (d <= s.r || d < Math.min(ptSeg(ax, az, s.x1, s.z1, s.x2, s.z2), ptSeg(bx, bz, s.x1, s.z1, s.x2, s.z2), s.r + CAR) - .05) return false;
    }
    for (let q = 1; q < L; q += .8) {
      const x = ax + ux * q, z = az + uz * q, side = q > 1.5 && L - q > 1.5 ? .6 : 0;
      for (let e = side ? -1 : 0; e <= (side ? 1 : 0); e++) { const n = hatch(N, x - uz * side * e, z + ux * side * e); if (n < 0 || !N.up[n] || (N.up[n] === 2 && N.cells[n].t < .3 + q / 9)) return false; }
    }
    return true;
  }
  // Where to steer to reach x,z: null when the way is straight, or when there is no way at all (then the caller drives straight, as ever).
  function detour(w, t, x, z) {
    const N = navOf(w); if (clear(N, t.x, t.z, x, z)) return null;
    const to = entry(N, x, z, true), F = to < 0 ? null : flood(w, N, t); if (!F || F.dist[to] >= FAR) return null;
    const path = []; for (let n = to; n >= 0 && n !== F.from; n = F.prev[n]) path.push(n);
    let at = path.length - 1; if (at < 0) return null;
    while (at > 0 && clear(N, t.x, t.z, N.cells[path[at - 1]].x, N.cells[path[at - 1]].z)) at--; // cut the corner as far as there is room
    const c = N.cells[path[at]]; return { x: c.x, z: c.z };
  }
  // Driving distance: straight if the way is clear, else round; far off if there is no way.
  function driveDist(w, t, x, z) {
    const N = navOf(w), d = Math.hypot(x - t.x, z - t.z); if (clear(N, t.x, t.z, x, z)) return d;
    const to = entry(N, x, z, true), F = to < 0 ? null : flood(w, N, t); return !F ? d : F.dist[to] >= FAR ? d + 40 : Math.max(d, F.dist[to] / 5);
  }
  TT.nav = { of: navOf, clear, detour, driveDist, entry, flood };

  // For a deck that falls away from w.m.cx,cz outwards in: goal for a bot that means to be on deck in a few seconds' time and still wants a fight.
  // left(s): how many hatches are meant to be up at round clock s. need[h]: how far out the best way from hatch h to the middle goes,
  // so a corner behind a cliff counts as lost as soon as its way out is.
  TT.botHold = function (w, t, S, left) {
    const N = navOf(w), m = w.m, far = n => Math.hypot(N.cells[n].x - m.cx, N.cells[n].z - m.cz);
    if (!N.far) N.far = N.list.map(far).sort((a, b) => a - b);
    if (!N.need) {
      const need = N.need = new Float32Array(N.S * N.S).fill(FAR), open = []; let core = -1;
      for (const n of N.list) if (N.up[n] === 1 && N.link[n] && (core < 0 || far(n) < far(core))) core = n;
      if (core >= 0) { need[core] = far(core); open.push(core); }
      while (open.length) { const n = open.pop(); for (let d = 0; d < 4; d++) { if (!(N.link[n] >> d & 1)) continue; const k = n + N.step[d]; if (N.up[k] !== 1) continue; const v = Math.max(need[n], far(k)); if (v < need[k]) { need[k] = v; open.push(k); } } }
    }
    const reach = s => N.far[TT.clamp(left(w.clock + s) - 12, 5, N.far.length - 1)]; // the rim is pulled loosely: count the outer few as gone
    const here = entry(N, t.x, t.z, true); if (here < 0) return null;
    const soon = reach(4.5), needAt = o => { const n = entry(N, o.x, o.z, true); return n < 0 ? FAR : N.need[n]; }, mine = N.up[here] === 1 ? N.need[here] : FAR;
    // Rivals on deck that will last are always fair game; one out on the rim only while our own spot is sound and it is near.
    const fair = o => needAt(o) <= soon || (mine <= soon && Math.hypot(o.x - t.x, o.z - t.z) < 7);
    if (mine <= reach(1.5)) { const c = TT.botChase(w, t, fair); if (c) return c; if (mine <= soon) return TT.botChase(w, t); }
    const F = flood(w, N, t); let best = -1, bd = FAR; if (!F) return null;
    for (const n of N.list) if (N.up[n] === 1 && N.need[n] <= soon && F.dist[n] < bd) { bd = F.dist[n]; best = n; }
    return best < 0 ? null : { x: N.cells[best].x, z: N.cells[best].z };
  };

  // Ram a rival. Clever bots prefer the one nearest the rim and come at it from the inside so the hit carries it out.
  TT.botChase = function (w, t, pick) {
    const S = SKILL[t.bot] || SKILL[1], b = t.brain; let best = null, bd = 1e9;
    for (const o of rivals(w, t)) {
      if (pick && !pick(o)) continue;
      let d = driveDist(w, t, o.x, o.z) + (b.foe === o.id ? -3 : 0) + (o.safe > 0 ? 8 : 0);
      if (w.mode.openEdge && S.wits) d -= edgeNear(w, o.x, o.z) * 6 * S.wits;
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) return null;
    b.foe = best.id; const dist = Math.hypot(best.x - t.x, best.z - t.z), lead = Math.min(.55, dist / 22) * (.4 + .6 * S.look);
    let x = best.x + best.vx * lead, z = best.z + best.vz * lead;
    if (S.wits > .5 && w.mode.openEdge) { // line up on the inner side first
      const c = centre(w), ox = best.x - c.x, oz = best.z - c.z, ol = Math.hypot(ox, oz) || 1, sx = t.x - c.x, sz = t.z - c.z;
      if ((sx * ox + sz * oz) / ol > ol - 1 && dist > 3) { const ix = best.x - ox / ol * 3.5, iz = best.z - oz / ol * 3.5; if (safe(w, ix, iz) && clear(navOf(w), ix, iz, best.x, best.z)) return { x: ix, z: iz, ram: false, foe: best }; } // not from the far side of a cliff
    }
    return { x, z, ram: true, foe: best };
  };
  // 0..1: how close the rim is round x,z.
  function edgeNear(w, x, z) { let n = 0; for (let i = 0; i < 8; i++) { const a = i * PI / 4; if (!safe(w, x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5)) n++; } return Math.min(1, n / 3); }
  TT.botEdge = edgeNear;

  TT.bot = function (w, t, dt) {
    const S = SKILL[t.bot] || SKILL[1], b = t.brain;
    b.next = (b.next || 0) - dt; if (b.next > 0) return; b.next = S.think * (.7 + .6 * w.rnd());
    if (w.phase !== 'play') { t.input = { x: 0, z: 0, boost: false, item: false }; return; }
    let goal = w.mode.botGoal ? w.mode.botGoal(w, t, S) : null;
    const hold = goal ? goal.hold : null;
    if (!goal) goal = TT.botChase(w, t) || wander(w, t);
    goal = pickup(w, t, S, goal);
    // Something in the way: steer for the next corner of the route instead. On ice there is nothing to go round, and the rink's goals lie behind its boards.
    const under = w.floorAt(t.x, t.z) || TT.FLAT; if (under.trac == null || under.ice) { const to = goal.foe || goal, via = detour(w, t, to.x, to.z); if (via) goal = { x: via.x, z: via.z, avoid: goal.avoid, via: true }; }
    const dx = goal.x - t.x, dz = goal.z - t.z, dist = Math.hypot(dx, dz) || 1e-6;
    const fl = w.floorAt(t.x, t.z) || TT.FLAT, trac = fl.trac == null ? 1 : fl.trac;
    // Steer to cancel sideways drift (moving floors, slopes, wind) as well as head for the goal.
    let ux = dx / dist, uz = dz / dist; const along = t.vx * ux + t.vz * uz, sx = t.vx - ux * along, sz = t.vz - uz * along, fix = .09 * S.look * trac; // on ice, sideways grip is weak: correcting drift wastes the heading
    ux -= sx * fix; uz -= sz * fix;
    // On ice (low traction) start braking early so it stops at the goal instead of sailing past.
    const brake = goal.slow && along > 3 && along * along > 2 * TT.PHYS.accel * trac * .55 * dist * (.4 + .6 * S.look);
    const want = (brake ? Math.atan2(-t.vz, -t.vx) : Math.atan2(uz, ux)) + (w.rnd() - .5) * S.aim;
    // Pick the heading nearest "want" whose path, drift included, stays on deck, off walls and out of danger.
    const v = Math.hypot(t.vx, t.vz), reach = 2.2 + v * .45 * S.look, avoid = (goal.avoid || []).concat(TT.saws ? TT.saws.avoid(w) : []);
    if (S.wits) for (const p of w.props) if ((p.kind === 'kelp' && !p.fly || p.kind === 'soap') && p.owner !== t.id) avoid.push({ x: p.x, z: p.z, r: (p.r || 1) + .6 }); // others' kelp and soap
    let bestA = want, bs = -1e9; const goalRoom = S.look > .5 ? TT.kit.wallDist(w, goal.x, goal.z) : 0;
    for (let i = 0; i < 16; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 8; let s = Math.cos(a - want) * 2;
      for (let k = 1; k <= 3; k++) {
        const q = k / 3, px = t.x + Math.cos(a) * reach * q + t.vx * .3 * q * S.look, pz = t.z + Math.sin(a) * reach * q + t.vz * .3 * q * S.look;
        if (!safe(w, px, pz) && !(goal.via && holds(w, px, pz, q))) s -= 4 / k;
        if (S.look > .5) { s -= danger(w, px, pz) * 2.5 * S.look / k; if (k === 1 && TT.kit.wallDist(w, px, pz) < t.r * .8 && dist > 3 && goalRoom > 2) s -= .8; }
        for (const o of avoid) if (Math.hypot(px - o.x, pz - o.z) < o.r) s -= 2.5 * S.look / k;
      }
      if (s > bs) { bs = s; bestA = a; }
    }
    const clear = bs > 1.2;
    // Drifting off the edge: brake against the drift (clever bots see it sooner).
    if (S.look > .5 && !safe(w, t.x + t.vx * .45 * S.look, t.z + t.vz * .45 * S.look) && v > 4) bestA = Math.atan2(-t.vz, -t.vx) * .6 + bestA * .4;
    // Stuck against something (barely moved for a second, measured in time so quick thinkers are not fooled by a slow turn): back off.
    const el = Math.min(.5, w.t - (b.lt || w.t)); b.lt = w.t;
    if (el > 0 && Math.hypot(t.x - (b.px || 0), t.z - (b.pz || 0)) < .8 * el) b.stuck = (b.stuck || 0) + el; else b.stuck = 0;
    b.px = t.x; b.pz = t.z;
    // Shuffling on one spot while trying to get somewhere (jammed against a rail or a parked car) counts as stuck too.
    if (goal.slow || !b.spot || Math.hypot(t.x - b.spot[0], t.z - b.spot[1]) > 1.3) b.spot = [t.x, t.z, w.t]; else if (w.t - b.spot[2] > 2.4) { b.stuck = 2; b.spot[2] = w.t; }
    if (b.stuck > 1.1) { b.back = .5 + w.rnd() * .4; b.backA = bestA + PI * (.6 + w.rnd() * .8); b.stuck = 0; }
    if (b.back > 0) { b.back -= el; bestA = b.backA; }
    const mag = goal.slow && dist < 3 ? Math.max(.45, dist / 3) : 1;
    const lined = Math.abs(TT.angDiff(t.a, Math.atan2(dz, dx))) < .45;
    const boost = clear && t.boost > .3 && w.rnd() < S.boost && (goal.ram ? dist < 11 && lined : goal.dash && dist > 9 && t.boost > .7 && lined);
    t.input = { x: Math.cos(bestA) * mag, z: Math.sin(bestA) * mag, boost, item: useItem(w, t, S, goal, dist) };
    if (S.pro) {
      const turn = v > 1 ? Math.abs(TT.angDiff(Math.atan2(t.vz, t.vx), bestA)) : 0, room = clear && !b.back && safe(w, t.x + Math.cos(bestA) * v * .6, t.z + Math.sin(bestA) * v * .6);
      const go = room && !goal.slow && turn < .5 && (goal.ram ? lined : dist > 12); t.input.boost = go && (t.boosting ? t.boost > 0 : t.boost > (goal.ram ? .25 : .5)); // a boost once lit is burned, and there is always some left for a hit
      t.input.drift = !w.mode.openEdge && trac > .6 && room && v > 16 && dist > 12 && (t.drift ? turn > .15 : turn > .8 && turn < 2.4);
    }
    if (hold != null) t.input.boost = hold; // carrying a puck: the button throws
  };
  // Going for a power-up: a magnet from as far as this level cares, the others from closer. One bot a side goes, whoever is nearest; never a keeper, a lined-up shot or a car that already has the puck.
  function pickup(w, t, S, goal) {
    if (w.opts.items === false || goal.busy || t.held) return goal;
    const gd = Math.hypot(goal.x - t.x, goal.z - t.z); if (goal.ram && gd < 8) return goal;
    if (w.mode.teams) { const own = TT.kit.goals(w)[t.team]; if (own && Math.hypot(goal.x - own.x, goal.z - own.z) < 7) return goal; }
    let best = null, bd = 1e9;
    for (const p of w.props) {
      if (p.kind !== 'pickup' || p.dead || !p.gives && t.item || t.fx.magnet > 0 && p.gives === 'shield') continue; const d = Math.hypot(p.x - t.x, p.z - t.z); if (d >= bd || d > S.want * (p.gives === 'magnet' ? 1 : p.gives ? .5 : .7)) continue;
      if (w.mode.teams && w.tubs.some(o => o !== t && o.team === t.team && o.bot != null && o.state === 'drive' && Math.hypot(p.x - o.x, p.z - o.z) < d)) continue;
      if (danger(w, p.x, p.z) > .2 || danger(w, t.x, t.z) > .2 || !safe(w, p.x, p.z)) continue; bd = d; best = p;
    }
    return best ? { x: best.x, z: best.z, avoid: goal.avoid } : goal;
  }
  function wander(w, t) {
    const b = t.brain; if (!b.roam || Math.hypot(b.roam.x - t.x, b.roam.z - t.z) < 3) { const c = TT.kit.spot(w); b.roam = c ? { x: c.x, z: c.z } : { x: 0, z: 0 }; }
    return b.roam;
  }
  // Items, by what they do. Easy bots fire whatever they hold after a while; clever ones wait for the right moment.
  function useItem(w, t, S, goal, dist) {
    const b = t.brain; if (!t.item) { b.held = 0; return false; }
    if (b.fired) { b.fired = false; return false; } // release so the next press is a fresh one
    b.held = (b.held || 0) + S.think; const id = t.item + ' ' + ((TT.items[t.item] || {}).name || '');
    const near = rivals(w, t).map(o => ({ o, d: Math.hypot(o.x - t.x, o.z - t.z) })), close = r => near.filter(n => n.d < r).length;
    const ahead = near.some(n => n.d < 12 && Math.abs(TT.angDiff(t.a, Math.atan2(n.o.z - t.z, n.o.x - t.x))) < .3);
    const behind = near.some(n => n.d < 7 && Math.abs(TT.angDiff(t.a + PI, Math.atan2(n.o.z - t.z, n.o.x - t.x))) < .6);
    const incoming = near.some(n => n.d < 5 && ((n.o.vx * (t.x - n.o.x) + n.o.vz * (t.z - n.o.z)) / n.d) > 7);
    const brink = edgeNear(w, t.x, t.z) > .3;
    let fire;
    if (w.rnd() > S.wits) fire = b.held > 2.5 && w.rnd() < .35;
    else if (/anchor/i.test(id)) fire = incoming || (brink && close(5) > 0) || (goal.ram && dist < 4.5);
    else if (/fog|horn/i.test(id)) fire = close(4.5) >= 2 || (close(4.5) >= 1 && w.mode.openEdge);
    else if (/kelp|net/i.test(id)) fire = ahead;
    else if (/bubble|float/i.test(id)) fire = !safe(w, t.x + t.vx * .5, t.z + t.vz * .5) || (brink && incoming);
    else if (/soap|slip/i.test(id)) fire = behind;
    else if (/spring|launch/i.test(id)) fire = goal.ram && dist < 6;
    else fire = close(6) > 0 && w.rnd() < .3;
    if (b.held > 14) fire = true;
    if (fire) b.fired = true;
    return fire;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
