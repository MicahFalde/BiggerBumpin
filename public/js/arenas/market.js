// Fish Market: a long quay with two conveyor belts running opposite ways. Heavy fish crates ride the belts,
// drop into a chute at the far end and come back out of the hopper at the start. Tubs can shove them about.
(function (g) {
  const TT = g.TT, HX = 24, HZ = 14, MOUTH = 4, E = .6;
  const BELTS = TT.MARKET_BELTS = [{ z0: -8, z1: -4, x0: -20, x1: 20, v: 5 }, { z0: 4, z1: 8, x0: -20, x1: 20, v: -5 }];
  const PER = 3, TX = 6; // crates a belt, how far out the ice tables stand
  const CR = 1, CM = 3; // crate radius and mass (a tub weighs 1)
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  const belt = (x, z) => { for (const b of BELTS) if (z > b.z0 && z < b.z1 && x > b.x0 && x < b.x1) return b; return null; };
  function rim() {
    const X = HX - E, Z = HZ - E, s = (x1, z1, x2, z2, o) => Object.assign({ x1, z1, x2, z2, kind: 'rail' }, o);
    return [s(-X, -Z, X, -Z), s(-X, Z, X, Z), s(-X, -Z, -X, -MOUTH), s(-X, -MOUTH, -X, MOUTH, { mouth: 0 }), s(-X, MOUTH, -X, Z), s(X, -Z, X, -MOUTH), s(X, -MOUTH, X, MOUTH, { mouth: 1 }), s(X, MOUTH, X, Z)];
  }
  function hopper(w, c) { const b = BELTS[c.belt]; c.x = b.v > 0 ? b.x0 + 1.2 : b.x1 - 1.2; c.z = (b.z0 + b.z1) / 2; c.vx = b.v * .5; c.vz = 0; c.y = 0; c.vy = 0; c.state = 'ride'; c.spin = (w.rnd() - .5) * .3; }
  TT.arena({
    id: 'market', old: true, name: 'Fish Market', size: 12, radius: Math.hypot(HX, HZ), half: { x: HX, z: HZ },
    has: (x, z) => Math.abs(x) < HX && Math.abs(z) < HZ,
    walls(open) {
      // Two ice tables on the middle walk stay put in every mode.
      const out = [{ x1: -TX, z1: -1, x2: -TX, z2: 1, r: .9, kind: 'table' }, { x1: TX, z1: -1, x2: TX, z2: 1, r: .9, kind: 'table' }];
      return open ? out : out.concat(rim());
    },
    goals: () => [{ x: -(HX - E), z: 0, w: MOUTH * 2, axis: 'x' }, { x: HX - E, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
      const crates = [];
      BELTS.forEach((b, k) => { for (let j = 0; j < PER; j++) { const c = { id: k * PER + j, belt: k, a: 0, y: 0, vy: 0 }; hopper(w, c); c.x = Math.sign(b.v) * (-14 + j * 11); c.a = w.rnd() * .4; crates.push(c); } });
      w.a = { t: 0, crates, closed: !w.mode.openEdge || w.mode.goals || w.mode.id === 'ball' };
    },
    step(w, dt, counting) {
      const a = w.a; a.t += dt; if (counting) return;
      const cs = a.crates;
      for (const c of cs) {
        if (c.state === 'wait') { c.wait -= dt; if (c.wait <= 0) { const b = BELTS[c.belt], hx = b.v > 0 ? b.x0 + 1.2 : b.x1 - 1.2, hz = (b.z0 + b.z1) / 2; if (!w.tubs.some(t => t.state === 'drive' && Math.hypot(t.x - hx, t.z - hz) < 2.4) && w.floorAt(hx, hz)) { hopper(w, c); w.emit('arena', { what: 'hopper', x: c.x, z: c.z }); } else c.wait = .5; } continue; }
        if (c.state === 'fall') { c.vy -= 26 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.a += c.spin * 4 * dt; if (c.y < -8) { c.state = 'wait'; c.wait = 3; w.emit('arena', { what: 'crateSplash', x: c.x, z: c.z }); } continue; }
        if (!w.floorAt(c.x, c.z)) { c.state = 'fall'; c.vy = 0; continue; }
        const b = belt(c.x, c.z);
        if (b) { const k = Math.min(1, 2.5 * dt); c.vx += (b.v - c.vx) * k; c.vz += (((b.z0 + b.z1) / 2 - c.z) * .8 - c.vz) * k; }
        else { const d = Math.exp(-2.6 * dt); c.vx *= d; c.vz *= d; }
        c.spin *= Math.exp(-3 * dt); c.a += c.spin * dt;
        c.x += c.vx * dt; c.z += c.vz * dt;
        if (b && (b.v > 0 ? c.x > b.x1 - .6 : c.x < b.x0 + .6)) { c.state = 'wait'; c.wait = 1.2 + w.rnd() * 1.5; w.emit('arena', { what: 'chute', x: c.x, z: c.z }); continue; }
        if (a.closed) {
          const X = HX - E - .3 - CR, Z = HZ - E - .3 - CR;
          if (Math.abs(c.x) > X && !(Math.abs(c.z) < MOUTH && w.mode.id === 'ball')) { c.x = Math.sign(c.x) * X; c.vx *= -.4; }
          if (Math.abs(c.z) > Z) { c.z = Math.sign(c.z) * Z; c.vz *= -.4; }
        }
        for (const s of w.walls) if (s.kind === 'table') { const dx = c.x - s.x1, dz = c.z - Math.max(s.z1, Math.min(s.z2, c.z)), d = Math.hypot(dx, dz), need = CR + s.r; if (d < need && d > 1e-6) { c.x += dx / d * (need - d); c.z += dz / d * (need - d); const vn = (c.vx * dx + c.vz * dz) / d; if (vn < 0) { c.vx -= 1.4 * vn * dx / d; c.vz -= 1.4 * vn * dz / d; } } }
      }
      // crate against crate
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
        const p = cs[i], q = cs[j]; if (p.state !== 'ride' || q.state !== 'ride') continue;
        let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d >= CR * 2 || d < 1e-6) continue; dx /= d; dz /= d;
        const push = (CR * 2 - d) / 2; p.x -= dx * push; p.z -= dz * push; q.x += dx * push; q.z += dz * push;
        const vn = (q.vx - p.vx) * dx + (q.vz - p.vz) * dz; if (vn < 0) { const J = -vn * .7; p.vx -= dx * J; p.vz -= dz * J; q.vx += dx * J; q.vz += dz * J; }
      }
      // crate against tub: a two body knock, the crate is three tubs heavy
      for (const c of cs) if (c.state === 'ride') for (const t of w.tubs) {
        if (t.state !== 'drive' || t.y > 1.2) continue;
        const h = TT.touch(t, c.x, c.z, CR); if (!h) continue; const dx = -h.nx, dz = -h.nz, im = 1 / t.mass, jm = 1 / CM, push = h.depth / (im + jm);
        t.x += dx * push * im; t.z += dz * push * im; c.x -= dx * push * jm; c.z -= dz * push * jm;
        const vn = (t.vx - c.vx) * dx + (t.vz - c.vz) * dz; if (vn >= 0) continue;
        const J = -(1.5) * vn / (im + jm);
        t.vx += dx * J * im; t.vz += dz * J * im; c.vx -= dx * J * jm; c.vz -= dz * J * jm; c.spin += (dx * c.vz - dz * c.vx) * .15;
        if (-vn > 5) w.emit('arena', { what: 'crate', id: t.id, power: -vn, x: c.x + dx * CR, z: c.z + dz * CR });
      }
    },
    floor(w, x, z) { const b = belt(x, z); return b ? { h: 0, vx: b.v, vz: 0, gx: 0, gz: 0, slip: .15 } : TT.FLAT; },
    // A crate heading your way, or standing on a belt that runs toward an open edge.
    danger(w, x, z) {
      let d = 0;
      for (const c of w.a.crates || []) if (c.state === 'ride') { const px = c.x + c.vx * .6, pz = c.z + c.vz * .6, q = Math.hypot(x - px, z - pz); if (q < 3) d = Math.max(d, 1 - q / 3); }
      if (!w.a.closed) { const b = belt(x, z); if (b && (b.v > 0 ? x > b.x1 - 4 : x < b.x0 + 4)) d = Math.max(d, .5); }
      return d;
    },
    // A circle, not the quay's outline: the deck falls away by distance from the middle, so equal distance is an equal start.
    spawn(i, n, team) { const a = ang(i, n, team); return { x: Math.cos(a) * 10.5, z: Math.sin(a) * 10.5 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
