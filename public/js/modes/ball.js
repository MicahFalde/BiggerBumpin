// Beach Ball: two teams, one big light ball, a goal at each end. Team 0 defends the -x goal.
// w.m.goals = [team 0 score, team 1 score] (the HUD reads it); w.m.nets = the two goal mouths.
// Events: 'goal' {team (that scored), by, x, z}, 'ballOut' {x,z}, 'kick' {id,power,x,z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 90, BR = 4.6, BM = .38, CAP = 42, PHYS = { fric: .55, bounce: .55, slope: 1, wall: .8 };
  // The goal team k defends is goals[k]; the ball beyond its line, inside the mouth, is a goal for the other team.
  function setGoals(w) {
    const gs = K.goals(w).slice(0, 2), ax = (gs[0].axis || 'x') === 'z' ? 'z' : 'x';
    gs.sort((a, b) => a[ax] - b[ax]);
    return gs.map((q, k) => ({ x: q.x, z: q.z, w: q.w || 8, ax, out: k ? 1 : -1, made: q.made, depth: q.depth || 99 }));
  }
  const past = (q, p) => { const along = q.ax === 'x' ? p.x : p.z, side = q.ax === 'x' ? p.z - q.z : p.x - q.x; const d = (along - q[q.ax]) * q.out; return d > 0 && d < q.depth && Math.abs(side) < q.w / 2; };
  // Kick-off spot: the clear hatch nearest the middle of the pitch.
  function kickoff(w) {
    const m = w.m, mx = (m.nets[0].x + m.nets[1].x) / 2, mz = (m.nets[0].z + m.nets[1].z) / 2; let best = null, bd = 1e9;
    for (const c of w.cells.values()) {
      if (c.state !== 'ok' || K.wallDist(w, c.x, c.z) < BR + .6) continue;
      const d = Math.hypot(c.x - mx, c.z - mz) + w.rnd() * .5; if (d < bd) { bd = d; best = c; }
    }
    return best || { x: mx, z: mz };
  }
  function drop(w) {
    const c = kickoff(w), m = w.m;
    m.ball = w.addProp({ kind: 'ball', x: c.x, z: c.z, y: 7, vx: 0, vz: 0, vy: 0, r: BR, last: -1, step: stepBall, touched: (w, t, b) => { b.last = t.id; }, fence: (t, q) => { const n = m.nets[t.team], line = n[n.ax] - n.out * (BR + .5); if ((q[n.ax] - line) * n.out > 0) q[n.ax] = line; } });
  }
  function stepBall(w, p, dt) {
    TT.puckPull(w, p, dt); K.roll(w, p, dt, PHYS);
    const v = Math.hypot(p.vx, p.vz), top = Math.max(CAP, p.top || 0); if (v > top) { p.vx *= top / v; p.vz *= top / v; }
    const m = w.m; if (w.phase !== 'play') return;
    for (let k = 0; k < 2; k++) if (past(m.nets[k], p)) {
      const team = 1 - k; m.goals[team]++; TT.powersOff(w); p.dead = true; m.ball = null; m.wait = 2.4;
      const by = p.last >= 0 && w.tubs[p.last].team === team ? p.last : -1; if (by >= 0) w.tubs[by].score++;
      w.emit('goal', { team, by, x: p.x, z: p.z }); if (w.win && m.goals[team] >= w.win) TT.endMatch(w, TT.rank(w, t => m.goals[t.team])); return;
    }
    if (p.lost) { p.dead = true; m.ball = null; m.wait = 1.2; w.emit('ballOut', { x: p.x, z: p.z }); }
  }
  // Get behind the ball on its line to (ax,az), then drive through it; go round it rather than knock it the wrong way.
  function push(t, p, ax, az) {
    const lead = .25, px = p.x + p.vx * lead, pz = p.z + p.vz * lead;
    let ux = ax - px, uz = az - pz; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const rx = t.x - px, rz = t.z - pz, back = rx * ux + rz * uz, side = -rx * uz + rz * ux, gap = BR + t.r;
    if (back < -.4 && Math.abs(side) < 3) return { x: px + ux * 3, z: pz + uz * 3, ram: ul < 22 };
    const bx = px - ux * (gap + .6), bz = pz - uz * (gap + .6);
    if (back > -gap * .5) { const s = side >= 0 ? 1 : -1; return { x: bx - uz * s * (gap + .8), z: bz + ux * s * (gap + .8), avoid: [{ x: p.x, z: p.z, r: gap + .2 }], dash: true }; }
    return { x: bx, z: bz, dash: true };
  }
  TT.mode({
    id: 'ball', name: 'Beach Ball', teams: true, nets: true, puck: true, openEdge: false, goal: 'Knock the ball into their goal', what: 'Knock the giant ball into their goal', time: TIME,
    init(w) {
      w.m = { goals: [0, 0], wait: 0, ball: null }; w.m.nets = setGoals(w); K.clock(w, TIME);
      for (const q of w.m.nets) if (q.made) { // generated goals: open the rail across the mouth
        w.walls = w.walls.filter(s => { const mx = (s.x1 + s.x2) / 2, mz = (s.z1 + s.z2) / 2; return !(Math.hypot(s.x2 - s.x1, s.z2 - s.z1) > .1 && Math.abs(mz - q.z) < q.w / 2 + 1.2 && (mx - q.x) * q.out > -3); });
      }
      drop(w);
    },
    step(w, dt) {
      const m = w.m;
      if (!m.ball) { m.wait -= dt; if (m.wait <= 0) drop(w); }
      const p = m.ball;
      if (p) for (const t of w.tubs) { // the ball is light: tubs shove it far, it barely shoves back
        if (t.state !== 'drive' || Math.abs(t.y - p.y) > BR + .4) continue;
        const h = TT.touch(t, p.x, p.z, BR); if (!h) continue; const nx = h.nx, nz = h.nz, tm = t.mass, B = TT.puckMass(p, BM), share = tm / (tm + B), over = h.depth;
        const c = TT.puckCatch(w, t, p, h); if (c) { p.last = t.id; if (c > 4) w.emit('kick', { id: t.id, power: c, x: p.x, z: p.z }); continue; }
        p.x += nx * over * share; p.z += nz * over * share; t.x -= nx * over * (1 - share); t.z -= nz * over * (1 - share);
        const close = (h.vx - p.vx) * nx + (h.vz - p.vz) * nz; if (close <= 0) continue;
        const J = (1.6 * close + 2) / (1 / B + 1 / tm) * (t.boosting ? 1.3 : 1);
        p.vx += nx * J / B; p.vz += nz * J / B; const R = p.heavy > 0 ? 1 : .5; t.vx -= nx * J / tm * R; t.vz -= nz * J / tm * R;
        TT.puckKick(w, t, p, nx, nz);
        if (close > 9 && p.ground) p.vy = Math.min(7, close * .3);
        p.last = t.id; if (close > 4) w.emit('kick', { id: t.id, power: close, x: p.x, z: p.z });
      }
      K.tick(w, dt, t => m.goals[t.team], 60);
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) { const o = plan(w, t, S); return o && w.arena.route ? w.arena.route(t, o) : o; },
    hud: (w, t) => w.m.goals[t.team]
  });
  function plan(w, t, S) {
      const m = w.m, p = m.ball, own = m.nets[t.team], aim = m.nets[1 - t.team];
      if (!p) { const c = kickoff(w); return { x: c.x + (own.x - c.x) * .25, z: c.z + (own.z - c.z) * .25, slow: true }; }
      const c = TT.puckCarry(t, p, aim.x + (aim.ax === 'x' ? aim.out : 0), aim.z + (aim.ax === 'z' ? aim.out : 0)); if (c) return c;
      if (w.rnd() > S.wits && S.wits < 1) return { x: p.x, z: p.z, ram: true }; // easy, and medium at times: run at the ball
      const mates = w.tubs.filter(o => o.team === t.team && o.state === 'drive').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      const role = mates.indexOf(t), danger = Math.hypot(p.x - own.x, p.z - own.z);
      if (mates.length >= 2 && role === mates.length - 1) { // keeper: clear it away when it comes close, else guard the mouth
        if (danger < 13) return Object.assign(push(t, p, 2 * p.x - own.x, 2 * p.z - own.z), { busy: true });
        const k = Math.min(.35, 6 / (danger + 1));
        return { x: own.x + (p.x - own.x) * k - own.out * (own.ax === 'x' ? 2.5 : 0), z: own.z + (p.z - own.z) * k - own.out * (own.ax === 'z' ? 2.5 : 0), slow: true, busy: true };
      }
      if (role >= 2 && mates.length >= 4) { // support: hang back on the line from the ball to our goal, ready for the rebound
        const ox = own.x - p.x, oz = own.z - p.z, ol = Math.hypot(ox, oz) || 1, k = Math.min(7, ol * .5), s = role % 2 ? 2.5 : -2.5;
        return { x: p.x + ox / ol * k + s * oz / ol, z: p.z + oz / ol * k - s * ox / ol, slow: true };
      }
      if (aim.depth < 99 && Math.abs(p.x) > Math.abs(aim.x) - 1) return push(t, p, Math.sign(p.x) * (Math.abs(aim.x) - 7), p.z >= 0 ? aim.w / 2 + 6 : -aim.w / 2 - 6); // beside or behind a net: bring it round
      return push(t, p, aim.x, aim.z);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
