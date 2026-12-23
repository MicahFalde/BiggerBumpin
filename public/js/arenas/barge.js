// Cold Barge: a flat fishing barge with its deck flooded and frozen. Big rounded rink, a wide open goal at each end that cars can drive into, and room to go behind it.
(function (g) {
  const TT = g.TT, L = 27.5, W = 15, C = 7, GOAL = 4.3, GX = 19.4, D = 4.1, NC = 1.9; // half length, half width, corner radius, half goal mouth, goal line, goal depth, goal's back corner radius
  const ICE = { h: 0, vx: 0, vz: 0, gx: 0, gz: 0, slip: .35, trac: 1 }; // slip: 0 holds like a normal deck, .9 is a loose skid
  const inNet = (e, x, z, m) => x * e > GX - m && x * e < GX + D + m && Math.abs(z) < GOAL + m;
  TT.arena({
    id: 'barge', old: true, name: 'Cold Barge', size: 15, radius: 26, only: ['hockey', 'ball'], rink: { L, W, C, GOAL, GX, D, NC }, frame: { x: L + .6, z: W + .4 },
    has: (x, z) => Math.abs(x) < L + 1.5 && Math.abs(z) < W + 1.5,
    floor: () => ICE,
    goals: () => [{ x: -GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }, { x: GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }],
    // Bots: back out of a goal through its mouth, and when a goal stands between a car and where it is going, head for its corner first.
    route(t, o) {
      const pad = 2;
      for (const e of [-1, 1]) {
        if (inNet(e, t.x, t.z, 0)) { if (inNet(e, o.x, o.z, 0)) return Object.assign({}, o, { z: TT.clamp(o.z, -GOAL + 1.4, GOAL - 1.4) }); return { x: e * (GX - 3), z: TT.clamp(t.z, -GOAL + 1.8, GOAL - 1.8), busy: o.busy }; }
        let hit = false; for (let k = 1; k < 24 && !hit; k++) { const q = k / 24; hit = inNet(e, t.x + (o.x - t.x) * q, t.z + (o.z - t.z) * q, .9); }
        if (!hit) continue;
        const front = v => (v - e * GX) * e < 0; if (inNet(e, o.x, o.z, .9) && front(t.x)) continue; // going in through the mouth
        const side = Math.abs(t.z) > 1 ? Math.sign(t.z) : (Math.sign(o.z) || 1), near = front(t.x) ? e * GX - e * pad : e * (GX + D) + e * pad, far = front(t.x) ? e * (GX + D) + e * pad : e * GX - e * pad;
        const level = Math.abs(t.z) > GOAL + .9; return { x: level ? far : near, z: side * (GOAL + pad), avoid: o.avoid, busy: o.busy };
      }
      return o;
    },
    walls() {
      const o = [], add = (x1, z1, x2, z2, kind, bounce) => o.push({ x1, z1, x2, z2, kind, bounce: bounce || .82, r: .3 });
      const arc = (e, s, x, z, r, n, kind, bounce) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI / 2, b = (i + 1) / n * Math.PI / 2; add(e * (x + r * Math.cos(a)), s * (z + r * Math.sin(a)), e * (x + r * Math.cos(b)), s * (z + r * Math.sin(b)), kind, bounce); } };
      for (const s of [-1, 1]) {
        add(-L + C, s * W, L - C, s * W, 'board');
        for (const e of [-1, 1]) {
          add(e * L, 0, e * L, s * (W - C), 'board'); arc(e, s, L - C, W - C, C, 7, 'board');
          add(e * GX, s * GOAL, e * (GX + D - NC), s * GOAL, 'net', .5); arc(e, s, GX + D - NC, GOAL - NC, NC, 4, 'net', .5); add(e * (GX + D), 0, e * (GX + D), s * (GOAL - NC), 'net', .5);
        }
      }
      return o;
    },
    spawn(i, n, team) { const k = Math.floor(i / 2), side = team === 0 || team === 1 ? team : i % 2, s = side ? 1 : -1; return { x: s * (k === 1 ? 16 : 7 + k), z: [0, 0, 6.5, -6.5][k % 4], a: side ? Math.PI : 0 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
