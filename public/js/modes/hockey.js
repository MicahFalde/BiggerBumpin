// Hockey: two teams, one puck, first to 5 or most goals after two minutes. Level at the end: next goal wins.
(function (g) {
  const TT = g.TT, TIME = 120, WIN = 5, PR = 4.4, PM = .3, TOP = 66; // PR: wider than a car is long, so a whole couch can lean on it at once
  function drop(w) { // face-off
    const m = w.m; w.tubs.forEach(t => { if (t.state !== 'out') TT.place(w, t); });
    const [mx, mz] = w.arena.mid ? w.arena.mid(w) : [0, 0];
    m.puck = w.addProp({ kind: 'puck', x: mx, z: mz + (w.rnd() - .5) * 2, vx: 0, vz: 0, r: PR, spin: 0, step: puck, touched: (w, t) => { touch(w, t); }, fence: (t, q) => { const s = t.team ? -1 : 1, line = w.arena.rink.GX - 1.5; if (s * q.x < -line) q.x = -s * line; } }); m.still = 0; m.hold = 0; w.emit('faceoff', { x: mx, z: mz });
  }
  // A shot that grazes a defender on its way in still belongs to the shooter: only two seconds without an attacker's touch makes it an own goal.
  function touch(w, t) { const m = w.m; m.touch[t.team] = t.id; m.at[t.team] = w.t; m.last = t.id; }
  function bounce(p, nx, nz, e, wx, wz) { const v = (p.vx - wx) * nx + (p.vz - wz) * nz; if (v >= 0) return 0; p.vx -= (1 + e) * v * nx; p.vz -= (1 + e) * v * nz; return -v; }
  function puck(w, p, dt) {
    const m = w.m, R = w.arena.rink, d = Math.exp(-.22 * dt); TT.puckPull(w, p, dt); p.vx *= d; p.vz *= d;
    for (const t of w.tubs) {
      if (t.state !== 'drive' || t.y > .8) continue; const h = TT.touch(t, p.x, p.z, PR); if (!h) continue; const nx = h.nx, nz = h.nz;
      const c = TT.puckCatch(w, t, p, h); if (c) { touch(w, t); if (c > 3) w.emit('puck', { x: p.x, z: p.z, power: c, by: t.id }); continue; }
      TT.puckPart(t, p, nx, nz, h.depth);
      const v = (p.vx - h.vx) * nx + (p.vz - h.vz) * nz; if (v >= 0) continue; // h.vx is the touching point, so a swung nose or tail slaps it
      const M = TT.puckMass(p, PM), J = -(1.75 + (t.boosting ? .35 : 0)) * v / (1 / M + 1 / t.mass); p.vx += nx * J / M; p.vz += nz * J / M; t.vx -= nx * J / t.mass; t.vz -= nz * J / t.mass;
      TT.puckKick(w, t, p, nx, nz); p.spin += (w.rnd() - .5) * 8; touch(w, t); if (v < -3) w.emit('puck', { x: p.x, z: p.z, power: -v, by: t.id });
    }
    const sp = Math.hypot(p.vx, p.vz), top = Math.max(TOP, p.top || 0); if (sp > top) { p.vx *= top / sp; p.vz *= top / sp; }
    p.x += p.vx * dt; p.z += p.vz * dt; p.spin *= Math.exp(-dt);
    for (const s of TT.wallsNear(w, p.x, p.z)) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, u = TT.clamp(((p.x - s.x1) * dx + (p.z - s.z1) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      let nx = p.x - s.x1 - dx * u, nz = p.z - s.z1 - dz * u; const q = Math.hypot(nx, nz) || 1, need = PR + s.r; if (q >= need) continue;
      nx /= q; nz /= q; p.x += nx * (need - q); p.z += nz * (need - q); const hit = bounce(p, nx, nz, .88, s.vx || 0, s.vz || 0); if (hit > 3) w.emit('puck', { x: p.x, z: p.z, power: hit, by: -1 });
    }
    if (Math.abs(p.x) > R.GX + 1 && Math.abs(p.x) < R.GX + R.D && Math.abs(p.z - Math.sign(p.x) * (R.GZ || 0)) < R.GOAL) return goal(w, p.x > 0 ? 0 : 1, p);
    const under = w.floorAt(p.x, p.z); if (under) { p.vx += ((under.gx || 0) * .6 + (under.vx ? (under.vx - p.vx) * .9 : 0)) * dt; p.vz += ((under.gz || 0) * .6 + (under.vz ? (under.vz - p.vz) * .9 : 0)) * dt; } else if (Math.abs(p.x) < R.L - 1 && Math.abs(p.z) < R.W - 1) { p.dead = true; m.puck = null; m.hold = 1; w.emit('ballOut', { x: p.x, z: p.z }); return; } // down a pit
    // Frozen against the boards or lost: new face-off.
    if (p.heavy > 0 || Math.hypot(p.x - (m.sx || 0), p.z - (m.sz || 0)) > 1.6) { m.sx = p.x; m.sz = p.z; m.still = 0; } else if ((m.still += dt) > 5 && w.clock > 6) { p.dead = true; m.puck = null; m.hold = .8; }
    if (Math.abs(p.x) > R.L + 1 || Math.abs(p.z) > R.W + 1) { p.dead = true; m.puck = null; m.hold = .8; }
  }
  function goal(w, team, p) {
    const m = w.m, own = m.last >= 0 && w.tubs[m.last].team !== team && w.t - m.at[team] > 2, by = m.touch[team];
    m.goals[team]++; TT.powersOff(w); if (by >= 0) w.tubs[by].score++; p.dead = true; m.puck = null; m.hold = 2; m.touch = [-1, -1]; m.at = [-99, -99]; m.last = -1; w.emit('goal', { team, by, own, x: p.x, z: p.z });
    if (w.win && m.goals[team] >= w.win || m.sudden) m.end = 1.4;
  }
  const finish = w => TT.endMatch(w, TT.rank(w, t => w.m.goals[t.team]));
  TT.PUCK = PR; // for the picture
  TT.mode({
    id: 'hockey', name: 'Hockey', teams: true, puck: true, openEdge: false, rink: true, goal: 'Put the puck in their net', what: 'Ice, a puck and goals you can drive into', time: TIME, win: WIN,
    init(w) { w.m = { left: w.time || TIME, goals: [0, 0], touch: [-1, -1], at: [-99, -99], last: -1, hold: 0, still: 0, end: 0, extra: 0, sudden: false }; drop(w); },
    step(w, dt) {
      const m = w.m; if (m.end) { m.end -= dt; if (m.end <= 0) finish(w); return; }
      if (!m.puck) { m.hold -= dt; if (m.hold <= 0) drop(w); return; } // clock stops between face-offs
      if (m.sudden && (m.extra += dt) > 60 && !w.people) return finish(w); // golden goal for as long as it takes, unless only bots are playing
      m.left = Math.max(0, m.left - dt); if (m.left === 0 && !m.sudden) { if (m.goals[0] !== m.goals[1]) finish(w); else { m.sudden = true; w.emit('sudden', {}); } }
    },
    hud: (w, t) => w.m.goals[t.team],
    botGoal(w, t) { const o = plan(w, t); return w.arena.route ? w.arena.route(t, o) : o; }
  });
  function plan(w, t) {
      const p = w.m.puck, R = w.arena.rink, s = t.team ? -1 : 1, own = -s * R.GX, gz = s * (R.GZ || 0); if (!p) return { x: own * .5, z: t.z * .5 };
      const c = TT.puckCarry(t, p, s * (R.GX + 1.5), gz); if (c) return c;
      const mates = w.tubs.filter(o => o.team === t.team && o.state === 'drive'), far = o => Math.hypot(o.x - p.x, o.z - p.z) + ((o.x - p.x) * s > 0 ? 5 : 0); // being past the puck is a bad angle
      mates.sort((a, b) => far(a) - far(b)); const role = mates.indexOf(t);
      if (role === 0 || (role === 1 && mates.length > 2)) { // the two nearest both go for it
        const look = Math.min(.6, far(t) / 22), px = TT.clamp(p.x + p.vx * look, -R.L + 1, R.L - 1), pz = TT.clamp(p.z + p.vz * look, -R.W + 1, R.W - 1);
        const deep = Math.abs(px) > R.GX - .6; // level with or behind a net: bring it round to the front
        let ax = deep ? Math.sign(px) * (R.GX - 7) - px : s * (R.GX + 1) - px, reach = PR + t.r * 1.4 + .3, az = deep ? (pz >= Math.sign(px) * (R.GZ || 0) ? R.GOAL + 6 : -R.GOAL - 6) + Math.sign(px) * (R.GZ || 0) - pz : (gz - pz) * .9; const q = Math.hypot(ax, az) || 1; ax /= q; az /= q;
        const along = (px - t.x) * ax + (pz - t.z) * az, off = Math.abs((px - t.x) * az - (pz - t.z) * ax);
        if (along > .5 && off < 3) return { x: px + ax * 3, z: pz + az * 3, ram: true };       // lined up: shoot
        const side = (t.z - pz) >= 0 ? 1 : -1; return { x: px - ax * reach, z: TT.clamp(pz - az * reach + (along < 0 ? side * 5 : 0), -R.W + 1.4, R.W - 1.4) }; // circle round behind it
      }
      if (role === mates.length - 1) return { x: own + s * 2.6, z: -gz + TT.clamp((p.z + gz) * .45, -R.GOAL + .4, R.GOAL - .4) };                                            // keeper
      return { x: TT.clamp(p.x - s * 5, -R.L + 3, R.L - 3), z: TT.clamp(p.z > 0 ? p.z - 6 : p.z + 6, -R.W + 2, R.W - 2) };                                    // open for the rebound
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
