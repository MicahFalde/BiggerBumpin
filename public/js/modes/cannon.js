// Cannonball, solo or in teams: drive over a ball to load it, then press boost to fire it the way the car points. A hit is a point and sends them flying; a car hit while loaded drops its ball.
// w.m.load[id] is true while a car is loaded. A ball stays dangerous until it slows (p.hot). Events: 'load' {id, x, z}, 'fire' {id, x, z, a}, 'shot' {id, by, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 90, R = .62, SPEED = 40, SLOW = 15, KNOCK = 24, PHYS = { fric: .75, bounce: .4, slope: .6, wall: .7 };
  const live = t => t.state === 'drive';
  function ball(w, x, z, o) { return w.addProp(Object.assign({ kind: 'shot', x, z, y: 0, vx: 0, vz: 0, vy: 0, r: R, by: -1, hot: false, wait: 0, step: fly }, o)); }
  function fly(w, p, dt) {
    p.wait -= dt; K.roll(w, p, dt, PHYS); if (p.lost) { p.dead = true; w.m.owe.push(1.5); w.emit('ballOut', { x: p.x, z: p.z }); return; }
    if (Math.hypot(p.vx, p.vz) < SLOW) p.hot = false; if (w.phase !== 'play') return;
    for (const t of w.flip ? w.tubs : w.tubs.slice().reverse()) {
      if (!live(t) || t.y > 1.4 || p.y > 1.6) continue;
      if (p.hot) {
        const me = w.tubs[p.by]; if (t === me || t.team === me.team || t.safe > 0) continue; const h = TT.touch(t, p.x, p.z, R + .15); if (!h) continue; const v = Math.hypot(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v;
        t.vx += ux * KNOCK; t.vz += uz * KNOCK; t.stun = Math.max(t.stun, .6); TT.twist(t, h.arm || .4, 9); t.lastHit = p.by; t.lastHitT = w.t; me.score++; me.hits++; if (w.m.goals) w.m.goals[me.team]++; p.hot = false; p.wait = .5; p.vx = -ux * 6; p.vz = -uz * 6; p.vy = 7; w.emit('shot', { id: t.id, by: p.by, x: t.x, z: t.z }); drop(w, t); return;
      }
      if (p.wait <= 0 && !w.m.load[t.id] && Math.hypot(p.x - t.x, p.z - t.z) < t.r + R + .35) { p.dead = true; w.m.load[t.id] = true; w.m.held[t.id] = true; w.m.aim[t.id] = .35; w.emit('load', { id: t.id, x: t.x, z: t.z }); return; }
    }
  }
  function drop(w, t) { if (!w.m.load[t.id]) return; w.m.load[t.id] = false; const a = w.rnd() * 6.28; ball(w, t.x, t.z, { y: 1.4, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, vy: 6, wait: .7 }); }
  function fire(w, t) {
    const c = Math.cos(t.a), s = Math.sin(t.a); w.m.load[t.id] = false; let x = t.x + c * 1.9, z = t.z + s * 1.9; if (K.wallDist(w, x, z) < R || !w.floorAt(x, z)) { x = t.x; z = t.z; } // nose against a wall
    ball(w, x, z, { y: .3, vx: c * SPEED + t.vx * .3, vz: s * SPEED + t.vz * .3, by: t.id, hot: true, wait: .25 }); t.vx -= c * 5; t.vz -= s * 5; w.emit('fire', { id: t.id, x, z, a: t.a });
  }
  // The rival most nearly in front of a car with nothing in the way: [car, how far off the nose].
  function mark(w, t, reach) { let best = null, bd = 9; const N = TT.nav.of(w); for (const o of w.tubs) { if (!live(o) || o.team === t.team || o.safe > 0) continue; const d = Math.hypot(o.x - t.x, o.z - t.z); if (d > reach) continue; const k = d / SPEED, off = Math.abs(TT.angDiff(t.a, Math.atan2(o.z + o.vz * k - t.z, o.x + o.vx * k - t.x))); if (off < bd && TT.nav.clear(N, t.x, t.z, o.x, o.z)) { bd = off; best = o; } } return best && [best, bd]; }
  TT.mode({
    id: 'cannon', name: 'Cannonball', either: true, openEdge: false, goal: 'Load a ball, boost to fire', what: 'Pick up a ball, point the car, fire', time: TIME,
    init(w) { const n = Math.max(3, Math.ceil(w.tubs.length * .8)); w.m = { load: w.tubs.map(() => false), held: w.tubs.map(() => true), aim: w.tubs.map(() => 0), owe: [] }; if (w.mode.teams) w.m.goals = [0, 0]; for (let i = 0; i < n; i++) w.m.owe.push(.1); K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m; m.owe = m.owe.map(s => s - dt); while (m.owe.some(s => s <= 0)) { m.owe.splice(m.owe.findIndex(s => s <= 0), 1); const on = w.props.filter(p => p.kind === 'shot'), c = K.spot(w, c => on.every(p => Math.hypot(p.x - c.x, p.z - c.z) > 6) && w.tubs.every(t => Math.hypot(t.x - c.x, t.z - c.z) > 4), 1.8); if (c) ball(w, c.x, c.z, { y: 5 }); else m.owe.push(1); }
      for (const t of w.tubs) {
        if (!live(t)) { drop(w, t); continue; } const press = t.input.boost && !m.held[t.id]; m.held[t.id] = !!t.input.boost; if (!m.load[t.id]) continue;
        if (t.bot == null) { if (press) fire(w, t); continue; }
        if ((m.aim[t.id] -= dt) > 0) continue; m.aim[t.id] = .1; const q = mark(w, t, 24); if (q && q[1] < [.3, .17, .09][t.bot] && w.rnd() < [.3, .5, .8][t.bot]) fire(w, t); // bots shoot when they are lined up, better ones more carefully
      }
      K.tick(w, dt, t => (m.goals ? m.goals[t.team] : t.score));
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); if (w.m.load[t.id]) { w.m.load[t.id] = false; w.m.owe.push(1); } return true; },
    botGoal(w, t, S) {
      const m = w.m, hot = S.wits ? w.props.filter(p => p.kind === 'shot' && p.hot && p.by !== t.id).map(p => ({ x: p.x + p.vx * .15, z: p.z + p.vz * .15, r: 2.2 })) : [];
      if (m.load[t.id]) { const q = mark(w, t, 30); if (q) { const o = q[0], k = Math.hypot(o.x - t.x, o.z - t.z) / SPEED; return { x: o.x + o.vx * k, z: o.z + o.vz * k, avoid: hot, busy: true }; } const c = TT.botChase(w, t); return c && Object.assign(c, { avoid: hot, ram: false }); }
      let best = null, bd = 1e9; for (const p of w.props) { if (p.kind !== 'shot' || p.hot || p.dead) continue; const d = TT.nav.driveDist(w, t, p.x, p.z) - (t.brain.ball === p.id ? 3 : 0); if (d < bd) { bd = d; best = p; } }
      if (!best) { const armed = w.tubs.filter(o => o.team !== t.team && live(o) && m.load[o.id] && Math.hypot(o.x - t.x, o.z - t.z) < 14); return armed.length && S.wits ? K.flee(w, t, armed) : null; } t.brain.ball = best.id; return { x: best.x + best.vx * .3, z: best.z + best.vz * .3, dash: true, avoid: hot };
    },
    hud: (w, t) => t.score, speed: SPEED
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
