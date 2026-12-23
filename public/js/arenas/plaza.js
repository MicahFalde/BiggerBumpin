// Fountain Plaza: a long square of paving round a fountain basin, set with water jets.
// A jet bubbles and its grate lifts for a moment before it bursts, and a burst throws any tub on it into the air.
(function (g) {
  const TT = g.TT, HX = 24, HZ = 14, MOUTH = 4, E = .6, TELL = 1.4, BURST = .45, REACH = 1.7;
  const JETS = TT.PLAZA_JETS = [[5, 5], [13, 5], [21, 5], [9, 11], [17, 11]].flatMap(([x, z]) => [{ x, z }, { x: -x, z }, { x, z: -z }, { x: -x, z: -z }]); // two staggered rows a side; the lane between the goals stays dry
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  function rim() {
    // The rail is topped with a glass screen: a jet can throw a tub against it but not over it.
    const X = HX - E, Z = HZ - E, s = (x1, z1, x2, z2, q) => Object.assign({ x1, z1, x2, z2, kind: 'rail', hop: 4.6 }, q);
    return [s(-X, -Z, X, -Z), s(-X, Z, X, Z), s(-X, -Z, -X, -MOUTH), s(-X, -MOUTH, -X, MOUTH, { mouth: 0 }), s(-X, MOUTH, -X, Z), s(X, -Z, X, -MOUTH), s(X, -MOUTH, X, MOUTH, { mouth: 1 }), s(X, MOUTH, X, Z)];
  }
  TT.arena({
    id: 'plaza', old: true, name: 'Fountain Plaza', size: 12, radius: Math.hypot(HX, HZ), half: { x: HX, z: HZ },
    has: (x, z) => Math.abs(x) < HX && Math.abs(z) < HZ,
    walls(open) { const out = [{ x1: 0, z1: 0, x2: 0, z2: 0, r: 2.4, bounce: .9, kind: 'basin' }]; return open ? out : out.concat(rim()); },
    goals: () => [{ x: -(HX - E), z: 0, w: MOUTH * 2, axis: 'x' }, { x: HX - E, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
      w.a = { closed: !w.mode.openEdge, jets: JETS.map(j => ({ x: j.x, z: j.z, state: 'idle', t: 3 + w.rnd() * 7 })) };
    },
    step(w, dt, counting) {
      if (counting) return;
      for (const j of w.a.jets) {
        j.t -= dt;
        if (j.state === 'idle') { if (j.t <= 0) { if (!w.floorAt(j.x, j.z)) { j.state = 'dry'; continue; } j.state = 'tell'; j.t = TELL; w.emit('arena', { what: 'tell', x: j.x, z: j.z }); } }
        else if (j.state === 'tell') { if (j.t <= 0) { j.state = 'burst'; j.t = BURST; w.emit('arena', { what: 'jet', x: j.x, z: j.z }); } }
        else if (j.state === 'burst') {
          for (const t of w.tubs) {
            if (t.state !== 'drive' || t.y > .3) continue;
            let dx = t.x - j.x, dz = t.z - j.z; const d = Math.hypot(dx, dz); if (d > REACH) continue;
            if (d < .2) { const a = w.rnd() * Math.PI * 2; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= d; dz /= d; }
            if (w.a.closed) { const c = Math.hypot(j.x, j.z); dx = -j.x / c; dz = -j.z / c; } // walled in: thrown back toward the fountain
            t.y = .05; t.vy = 12.5 + w.rnd() * 2; t.vx = t.vx * .5 + dx * 5; t.vz = t.vz * .5 + dz * 5; t.fx.launched = 1.4; t.stun = Math.max(t.stun, .3);
            w.emit('arena', { what: 'launch', id: t.id, x: t.x, z: t.z });
          }
          if (j.t <= 0) { j.state = 'idle'; j.t = 3.5 + w.rnd() * 6; }
        }
      }
    },
    floor: () => TT.FLAT,
    // A jet that is telling or bursting, within its reach and a little more.
    danger(w, x, z) {
      let d = 0; for (const j of w.a.jets || []) if (j.state === 'tell' || j.state === 'burst' || (j.state === 'idle' && j.t < .8)) { const q = Math.hypot(x - j.x, z - j.z); if (q < REACH + 1.3) d = Math.max(d, j.state === 'idle' ? .4 : 1 - Math.max(0, q - REACH) / 1.3 * .5); }
      return d;
    },
    // A circle: the deck falls away by distance from the middle, so equal distance is an equal start.
    spawn(i, n, team) { const a = ang(i, n, team); return { x: Math.cos(a) * 10, z: Math.sin(a) * 10 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
