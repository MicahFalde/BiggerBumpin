// Carousel Deck: round pier-end deck around a fairground hub. The outer ring turns, and reverses now and then.
(function (g) {
  const TT = g.TT, R = 23, IN = 11, RAIL = R - 1, MOUTH = 4;
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  TT.arena({
    id: 'carousel', old: true, name: 'Carousel Deck', size: 12, radius: R, inner: IN,
    has: (x, z) => Math.hypot(x, z) < R,
    walls(open) {
      const out = [{ x1: 0, z1: 0, x2: 0, z2: 0, r: 2, bounce: 1.1, kind: 'hub' }]; if (open) return out;
      const N = 36; for (let i = 0; i < N; i++) {
        const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, s = { x1: Math.cos(a) * RAIL, z1: Math.sin(a) * RAIL, x2: Math.cos(b) * RAIL, z2: Math.sin(b) * RAIL, kind: 'rail' };
        const mz = (s.z1 + s.z2) / 2, mx = (s.x1 + s.x2) / 2; if (Math.abs(mz) < MOUTH) s.mouth = mx < 0 ? 0 : 1;
        out.push(s);
      }
      return out;
    },
    goals: () => [{ x: -RAIL, z: 0, w: MOUTH * 2, axis: 'x' }, { x: RAIL, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      w.a = { spin: 0, want: .3, flip: 9, ang: 0 };
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
    },
    step(w, dt) { const a = w.a; a.flip -= dt; if (a.flip <= 0) { a.flip = 8 + w.rnd() * 5; a.want = -Math.sign(a.want) * (.26 + w.rnd() * .2); w.emit('arena', { what: 'reverse' }); } a.spin += (a.want - a.spin) * Math.min(1, dt * 1.2); a.ang += a.spin * dt; },
    floor(w, x, z) { const d = Math.hypot(x, z); if (d < IN) return TT.FLAT; return { h: 0, vx: -z * w.a.spin, vz: x * w.a.spin, gx: 0, gz: 0, slip: 0 }; },
    // The ring flings you outward: the faster it turns and the nearer the rim, the riskier.
    danger(w, x, z) { const d = Math.hypot(x, z); return d < IN ? 0 : Math.min(1, Math.abs(w.a.spin || 0) * 1.6 * (d - IN) / (R - IN)); },
    spawn(i, n, team) { const a = ang(i, n, team); return { x: Math.cos(a) * 15.5, z: Math.sin(a) * 15.5 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
