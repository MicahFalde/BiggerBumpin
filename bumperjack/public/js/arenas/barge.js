// Cold Barge: a flat fishing barge with its deck flooded and frozen. Rounded rink, a net at each end with room to drive behind it.
(function (g) {
  const TT = g.TT, L = 20.8, W = 11, C = 5.5, GOAL = 3, GX = 14.5, D = 2.3; // half length, half width, corner radius, half goal mouth, goal line, net depth
  const ICE = { h: 0, vx: 0, vz: 0, gx: 0, gz: 0, slip: .9, trac: .8 };
  TT.arena({
    id: 'barge', name: 'Cold Barge', size: 11, radius: 20, only: ['hockey', 'ball'], rink: { L, W, C, GOAL, GX, D }, frame: { x: 21.4, z: 11.4 },
    has: (x, z) => Math.abs(x) < 22 && Math.abs(z) < 12,
    floor: () => ICE,
    goals: () => [{ x: -GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }, { x: GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }],
    // Bots: when a net stands between a car and where it is going, head for the net's corner first.
    route(t, o) {
      const pad = 1.7;
      for (const e of [-1, 1]) {
        const x0 = e * GX - (e < 0 ? D : 0), x1 = x0 + D, z0 = -GOAL, z1 = GOAL; let hit = false;
        for (let k = 1; k < 12 && !hit; k++) { const q = k / 12, x = t.x + (o.x - t.x) * q, z = t.z + (o.z - t.z) * q; hit = x > x0 - .9 && x < x1 + .9 && z > z0 - .9 && z < z1 + .9; }
        if (!hit) continue;
        const inside = o.x > x0 - .9 && o.x < x1 + .9 && Math.abs(o.z) < GOAL + .9, front = v => (v - e * GX) * e < 0; if (inside && front(t.x)) continue; // shooting into the mouth
        const side = Math.abs(t.z) > 1 ? Math.sign(t.z) : (Math.sign(o.z) || 1), near = front(t.x) ? e * GX - e * pad : e * (GX + D) + e * pad, far = front(t.x) ? e * (GX + D) + e * pad : e * GX - e * pad, zc = side * (GOAL + pad);
        const level = Math.abs(t.z) > GOAL + .9; return { x: level ? far : near, z: zc, avoid: o.avoid, busy: o.busy };
      }
      return o;
    },
    walls() {
      const o = [], add = (x1, z1, x2, z2, kind, bounce) => o.push({ x1, z1, x2, z2, kind, bounce: bounce || .82, r: .3 });
      for (const s of [-1, 1]) {
        add(-L + C, s * W, L - C, s * W, 'board');
        for (const e of [-1, 1]) {
          add(e * L, 0, e * L, s * (W - C), 'board'); add(e * GX, s * GOAL, e * (GX + D), s * GOAL, 'net', .5);
          for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI / 2, b = (i + 1) / 6 * Math.PI / 2; add(e * (L - C + C * Math.cos(a)), s * (W - C + C * Math.sin(a)), e * (L - C + C * Math.cos(b)), s * (W - C + C * Math.sin(b)), 'board'); }
        }
        add(s * (GX + D), -GOAL, s * (GX + D), GOAL, 'net', .5); add(s * GX, -GOAL, s * GX, GOAL, 'crease', .5); // stops tubs, lets the puck through
      }
      return o;
    },
    spawn(i, n, team) { const k = Math.floor(i / 2), s = team ? 1 : -1; return { x: s * (k === 1 ? 12 : 6 + k), z: [0, 0, 5, -5][k % 4], a: team ? Math.PI : 0 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
