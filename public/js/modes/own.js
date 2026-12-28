// Own the Puck, solo or in teams: the puck wears the colour of whoever hit it last, and the clock runs for them.
// Most seconds after five minutes wins. Events: 'take' {id, from, x, z}, 'puck' {x, z, power, by}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 300, PR = 4, PM = .3, TOP = 62, POP = 22, KEEP = .6, ROLL = { rail: 99, fric: .4, bounce: .3, slope: .5, wall: .85 };
  // rail: outer walls stop the puck at any height, so one hit as it drops in cannot sail over them.
  function drop(w) {
    const c = K.spot(w, c => !w.tubs.some(t => t.state === 'drive' && Math.hypot(t.x - c.x, t.z - c.z) < 7), 4) || { x: 0, z: 0 };
    w.m.puck = w.addProp({ kind: 'puck', x: c.x, z: c.z, y: 4, vx: 0, vz: 0, vy: 0, r: PR, spin: 0, step: puck, touched: claim }); w.m.own = -1; w.m.still = 0;
  }
  // A hit makes the puck yours and sends it flying, so it leaves the crowd instead of flickering between bumpers in it.
  function claim(w, t, p) {
    const m = w.m; if (w.phase !== 'play' || m.own === t.id) return; const from = m.own, rival = from < 0 || w.tubs[from].team !== t.team; if (rival && m.keep > 0) return; m.own = t.id;
    if (rival) { m.keep = KEEP; m.takes[t.id]++; w.emit('take', { id: t.id, from, x: p.x, z: p.z }); }
  }
  function puck(w, p, dt) {
    const m = w.m; m.keep = Math.max(0, m.keep - dt); TT.puckPull(w, p, dt);
    for (const t of w.flip ? w.tubs : w.tubs.slice().reverse()) {
      if (t.state !== 'drive' || Math.abs(t.y - p.y) > 1.2) continue; const h = TT.touch(t, p.x, p.z, PR); if (!h) continue;
      const c = TT.puckCatch(w, t, p, h); if (c) { claim(w, t, p); if (c > 3) w.emit('puck', { x: p.x, z: p.z, power: c, by: t.id }); continue; }
      TT.puckPart(t, p, h.nx, h.nz, h.depth); const v = (p.vx - h.vx) * h.nx + (p.vz - h.vz) * h.nz;
      if (v < 0) { const M = TT.puckMass(p, PM), J = -(1.6 + (t.boosting ? .35 : 0)) * v / (1 / M + 1 / t.mass); p.vx += h.nx * J / M; p.vz += h.nz * J / M; t.vx -= h.nx * J / t.mass; t.vz -= h.nz * J / t.mass; p.spin += (w.rnd() - .5) * 8; TT.puckKick(w, t, p, h.nx, h.nz); if (v < -3) w.emit('puck', { x: p.x, z: p.z, power: -v, by: t.id }); }
      const was = m.own; claim(w, t, p); if (m.own !== was && !(t.fx.magnet > 0) && !(p.heavy > 0)) { const q = p.vx * h.nx + p.vz * h.nz; if (q < POP) { p.vx += h.nx * (POP - q); p.vz += h.nz * (POP - q); } }
    }
    K.roll(w, p, dt, ROLL); const q = Math.hypot(p.vx, p.vz), top = Math.max(TOP, p.top || 0); if (q > top) { p.vx *= top / q; p.vz *= top / q; } p.spin *= Math.exp(-dt); if (p.hitWall > 3) w.emit('puck', { x: p.x, z: p.z, power: p.hitWall, by: -1 }); p.hitWall = 0;
    if (p.heavy > 0 || Math.hypot(p.x - (m.sx || 0), p.z - (m.sz || 0)) > 1.6) { m.sx = p.x; m.sz = p.z; m.still = 0; } else m.still += dt; // pinned in a corner, however much it wriggles: it comes down somewhere else
    if (p.lost || m.still > 5) { p.dead = true; m.puck = null; m.wait = 1; }
  }
  const total = (w, t) => (w.mode.teams ? w.tubs.reduce((a, o) => a + (o.team === t.team ? w.m.held[o.id] : 0), 0) : w.m.held[t.id]);
  TT.mode({
    id: 'own', name: 'Own the Puck', either: true, ice: true, puck: true, openEdge: false, goal: 'Keep the puck your colour', what: 'The puck takes your colour. Hold it longest', time: TIME,
    init(w) { w.walls = w.walls.filter(s => s.kind !== 'net' && s.kind !== 'crease'); w.m = { own: -1, held: w.tubs.map(() => 0), wait: 0, still: 0, keep: 0, takes: w.tubs.map(() => 0) }; if (w.mode.teams) w.m.goals = [0, 0]; K.clock(w, TIME); drop(w); },
    step(w, dt) {
      const m = w.m; if (!m.puck) { m.wait -= dt; if (m.wait <= 0) drop(w); }
      else if (m.own >= 0) { const t = w.tubs[m.own]; m.held[t.id] += dt; t.score = Math.floor(m.held[t.id]); if (m.goals) m.goals[t.team] = Math.floor(total(w, t)); }
      K.tick(w, dt, t => total(w, t));
    },
    botGoal(w, t, S) {
      const m = w.m, p = m.puck; if (!p) return null; const o = m.own >= 0 ? w.tubs[m.own] : null, mine = o && o.team === t.team;
      const lead = Math.min(.5, Math.hypot(p.x - t.x, p.z - t.z) / 24) * S.look, px = p.x + p.vx * lead, pz = p.z + p.vz * lead;
      if (!mine) {
        const near = w.tubs.filter(q => q.state === 'drive' && q.team === t.team).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).indexOf(t);
        if (w.mode.teams && near > 1) return TT.botChase(w, t);
        if (w.mode.teams || near < 3 || !S.wits) return { x: px, z: pz, ram: true };
        const v = Math.hypot(p.vx, p.vz) || 1, x = p.x + p.vx / v * 9, z = p.z + p.vz / v * 9; return w.floorAt(x, z) ? { x, z, slow: true } : TT.botChase(w, t); // the back of the crowd waits where it is going, not in the scrum
      }
      if (o !== t) return TT.botChase(w, t, q => Math.hypot(q.x - p.x, q.z - p.z) < 13) || { x: px, z: pz, slow: true }; // hold rivals off a mate's puck
      const far = K.flee(w, p, w.tubs.filter(q => q.state === 'drive' && q.team !== t.team)); const ax = far.x - px, az = far.z - pz, l = Math.hypot(ax, az) || 1; // knock it toward open floor
      const back = (t.x - px) * ax / l + (t.z - pz) * az / l; return back < -.5 ? { x: px + ax / l * 3, z: pz + az / l * 3 } : { x: px - ax / l * (PR + 2), z: pz - az / l * (PR + 2) };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
