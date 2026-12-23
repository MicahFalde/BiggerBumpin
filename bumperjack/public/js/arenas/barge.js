// Cold Barge: a flat fishing barge with its deck flooded and frozen. Rounded rink, a goal at each end.
(function (g) {
  const TT = g.TT, L = 17, W = 10.5, C = 5, GOAL = 3; // half length, half width, corner radius, half goal mouth
  const ICE = { h: 0, vx: 0, vz: 0, gx: 0, gz: 0, slip: .9, trac: .5 };
  TT.arena({
    id: 'barge', name: 'Cold Barge', size: 11, radius: 20, only: ['hockey', 'ball'], rink: { L, W, C, GOAL }, frame: { x: 18.5, z: 11 },
    has: (x, z) => Math.abs(x) < 20 && Math.abs(z) < 12,
    floor: () => ICE,
    goals: () => [{ x: -L, z: 0, w: GOAL * 2, axis: 'x' }, { x: L, z: 0, w: GOAL * 2, axis: 'x' }],
    walls() {
      const o = [], add = (x1, z1, x2, z2, kind, bounce) => o.push({ x1, z1, x2, z2, kind, bounce: bounce || .82, r: .3 });
      for (const s of [-1, 1]) {
        add(-L + C, s * W, L - C, s * W, 'board');
        for (const e of [-1, 1]) {
          add(e * L, s * GOAL, e * L, s * (W - C), 'board');
          for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI / 2, b = (i + 1) / 6 * Math.PI / 2; add(e * (L - C + C * Math.cos(a)), s * (W - C + C * Math.sin(a)), e * (L - C + C * Math.cos(b)), s * (W - C + C * Math.sin(b)), 'board'); }
        }
        add(s * L, -GOAL, s * L, GOAL, 'crease', .5); // stops tubs, lets the puck through
      }
      return o;
    },
    spawn(i, n, team) { const k = Math.floor(i / 2), s = team ? 1 : -1; return { x: s * (k === 1 ? 14 : 6 + k), z: [0, 0, 5, -5][k % 4], a: team ? Math.PI : 0 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
