// Putters: everyone has a ball of their own and there is one cup. Knock yours in for a point, or for FAR points from a long way off; then the cup moves and your ball comes back somewhere else.
// Any car can knock any ball away. w.m.balls[id] is each car's ball (null while it is coming back), w.m.cup {x, z}. Events: 'kick' {id, power, x, z}, 'holed' {id, n, x, z}, 'spot' {x, z}, 'ballOut' {x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 120, R = .85, CUP = 1.75, FAST = 26, LONG = 13, FAR = 2, BM = .16, CAP = 34, BACK = 1.4, PHYS = { fric: 1.5, bounce: .45, slope: 1, wall: .75 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function cup(w) { const m = w.m, c = K.spot(w, c => !m.cup || dist(c, m.cup) > 12 && m.balls.every(b => !b || dist(b, c) > 5), 2.4) || { x: 0, z: 0 }; m.cup = { x: c.x, z: c.z, t: w.t }; w.emit('spot', { x: c.x, z: c.z }); }
  function tee(w, id) { const m = w.m, c = K.spot(w, c => dist(c, m.cup) > 11 && m.balls.every(b => !b || dist(b, c) > 3.5) && w.tubs.every(t => dist(t, c) > 3), 2.2) || { x: 0, z: 0 }; m.balls[id] = w.addProp({ kind: 'putt', of: id, x: c.x, z: c.z, y: 4, vx: 0, vz: 0, vy: 0, r: R, sx: c.x, sz: c.z, brain: {}, step: roll }); }
  function roll(w, p, dt) {
    K.roll(w, p, dt, PHYS); const m = w.m, v = Math.hypot(p.vx, p.vz); if (v > CAP) { p.vx *= CAP / v; p.vz *= CAP / v; } if (w.phase !== 'play' || p.dead) return;
    if (p.lost) { p.dead = true; m.balls[p.of] = null; m.back[p.of] = BACK; w.emit('ballOut', { x: p.x, z: p.z }); return; }
    const d = dist(p, m.cup); if (d > CUP * 1.5 || p.y > .4) return; if (d < CUP && v < FAST) {
      const n = Math.hypot(p.sx - m.cup.x, p.sz - m.cup.z) > LONG ? FAR : 1, t = w.tubs[p.of]; p.dead = true; m.balls[p.of] = null; m.back[p.of] = BACK; t.score += n; if (m.goals) m.goals[t.team] += n; w.emit('holed', { id: p.of, n, x: p.x, z: p.z }); m.move = true; return;
    }
    if (v < FAST) { p.vx += (m.cup.x - p.x) * 26 * dt; p.vz += (m.cup.z - p.z) * 26 * dt; } // the lip
  }
  TT.mode({
    id: 'putt', name: 'Putters', either: true, openEdge: false, goal: 'Knock your own ball in the cup', what: 'Everyone has a golf ball. One cup', time: TIME,
    init(w) { w.m = { balls: w.tubs.map(() => null), back: w.tubs.map(() => 0), cup: null }; if (w.mode.teams) w.m.goals = [0, 0]; cup(w); w.tubs.forEach((t, i) => tee(w, i)); K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m; if (m.move) { m.move = false; cup(w); }
      m.balls.forEach((b, i) => { if (!b && (m.back[i] -= dt) <= 0) tee(w, i); });
      for (const p of m.balls) if (p) for (const t of w.flip ? w.tubs : w.tubs.slice().reverse()) {
        if (t.state !== 'drive' || Math.abs(t.y - p.y) > R + .6) continue; const h = TT.touch(t, p.x, p.z, R); if (!h) continue; p.x += h.nx * h.depth; p.z += h.nz * h.depth;
        const close = (h.vx - p.vx) * h.nx + (h.vz - p.vz) * h.nz; if (close <= 0) continue; const J = 1.45 * close / (1 / BM + 1 / t.mass); p.vx += h.nx * J / BM; p.vz += h.nz * J / BM; t.vx -= h.nx * J / t.mass * .4; t.vz -= h.nz * J / t.mass * .4;
        p.sx = p.x; p.sz = p.z; if (close > 4) w.emit('kick', { id: t.id, power: close, x: p.x, z: p.z });
      }
      K.tick(w, dt, t => (m.goals ? m.goals[t.team] : t.score));
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) {
      const m = w.m, p = m.balls[t.id]; if (!p) return { x: m.cup.x * .5, z: m.cup.z * .5, slow: true };
      const to = TT.nav.detour(w, p, m.cup.x, m.cup.z) || m.cup, lead = .22, px = p.x + p.vx * lead, pz = p.z + p.vz * lead; let ux = to.x - px, uz = to.z - pz; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L; // round corners the way a car would drive
      const rx = t.x - px, rz = t.z - pz, back = rx * ux + rz * uz, side = -rx * uz + rz * ux, gap = R + t.r;
      if (back < -.3 && Math.abs(side) < 1.1) return { x: px + ux * 3, z: pz + uz * 3, ram: L < 16 && L > 7, busy: true, slow: L < 4 };
      let bx = px - ux * (gap + 1.2), bz = pz - uz * (gap + 1.2); if (!w.floorAt(bx, bz) || K.wallDist(w, bx, bz) < 1) return { x: p.x, z: p.z, busy: true }; // no room behind it: just knock it loose
      if (back > -gap * .5) { const s = side >= 0 ? 1 : -1; bx -= uz * s * (gap + .6); bz += ux * s * (gap + .6); return { x: bx, z: bz, avoid: [{ x: p.x, z: p.z, r: gap }], dash: true, busy: true }; }
      return { x: bx, z: bz, busy: true, slow: true };
    },
    hud: (w, t) => t.score, cup: CUP, ball: R
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
