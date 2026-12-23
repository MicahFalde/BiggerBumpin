// The maps: one flat floor in one colour, thick walls, one idea each. Everything a map is made of is in the list at the bottom.
//   shape: outline points; walls: [x1,z1,x2,z2] lines inside; bumps: [x,z,r] springy posts; pits: [x1,z1,x2,z2] holes; belts: [x1,z1,x2,z2,push] strips that push along x. Pits and belts sit on whole hatches (even numbers).
// Every map keeps the same two goals, so every game, hockey too, works on every map.
(function (g) {
  const TT = g.TT, L = 36, W = 19.5, GOAL = 4.8, GX = 26, D = 4.6, NC = 2.1; // half length, half width, half goal mouth, goal line, goal depth, goal's back corner radius
  const ICE = Object.assign({}, TT.FLAT, { slip: .2 }), arc = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const q = a + (b - a) * i / n; return [x + r * Math.cos(q), z + r * Math.sin(q)]; }), PI = Math.PI;
  const box = (l, w, c) => [...arc(l - c, w - c, c, 0, PI / 2, 8), ...arc(-l + c, w - c, c, PI / 2, PI, 8), ...arc(-l + c, -w + c, c, PI, PI * 1.5, 8), ...arc(l - c, -w + c, c, PI * 1.5, PI * 2, 8)];
  const line = (p, shut) => p.slice(shut ? 0 : 1).map((q, i) => { const o = shut ? p[(i + p.length - 1) % p.length] : p[i]; return [o[0], o[1], q[0], q[1]]; }).filter(s => Math.hypot(s[0] - s[2], s[1] - s[3]) > .01);
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const within = (l, x, z) => (l || []).find(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
  function map(m) {
    m.shape = m.shape.filter((q, i, l) => { const o = l[(i + l.length - 1) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > .01; });
    const solid = (x, z) => inside(m.shape, x, z) && !within(m.pits, x, z), nets = [];
    const seg = (q, kind, o) => Object.assign({ x1: q[0], z1: q[1], x2: q[2], z2: q[3], kind }, o);
    for (const e of [-1, 1]) for (const s of [-1, 1]) { const back = arc(GX + D - NC, GOAL - NC, NC, 0, PI / 2, 4).reverse(); for (const q of line([[GX, GOAL], ...back, [GX + D, 0]])) nets.push(seg([e * q[0], s * q[1], e * q[2], s * q[3]], 'net', { bounce: .5 })); }
    const belts = (m.belts || []).map(b => [b, [TT.FLAT, ICE].map(f => Object.assign({}, f, { gx: b[4] }))]);
    TT.arena({
      id: m.id, name: m.name, plain: m, size: 19, radius: 34, rink: { L, W, C: 7, GOAL, GX, D, NC }, frame: { x: L + 1, z: W + .9 },
      has: solid, solid: (w, x, z) => !w.mode.openEdge && solid(x, z), // the floor runs right up to a curved wall, not just to the last whole hatch
      floor(w, x, z) { const ice = w.mode.id === 'hockey' ? 1 : 0, b = belts.find(q => within([q[0]], x, z)); return b ? b[1][ice] : ice ? ICE : TT.FLAT; },
      goals: () => [{ x: -GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }, { x: GX, z: 0, w: GOAL * 2, axis: 'x', depth: D }],
      walls: open => [...(open ? [] : line(m.shape, true).map(q => seg(q, 'edge', { hop: 4.6 }))), ...(m.walls || []).map(q => seg(q, 'wall', { r: .5 })), ...(m.bumps || []).map(([x, z, r]) => ({ x1: x, z1: z, x2: x, z2: z, r, bounce: 1.35, kind: 'bump' }))],
      init(w) { if (w.mode.id === 'hockey' || w.mode.id === 'ball') w.walls.push(...nets.map(s => Object.assign({ r: .3 }, s))); },
      spawn(i, n, team) { const k = i >> 1, side = team === 0 || team === 1 ? team : i % 2, s = side ? 1 : -1; return { x: s * [8, 21, 14, 14][k % 4], z: [0, 0, 12, -12][k % 4], a: side ? PI : 0 }; }
    });
  }
  const eye = arc(0, 0, 9.4, PI * .2, PI * .8, 12), dip = Math.acos(16.5 / 19.5);
  map({ id: 'slab', name: 'Slab', floor: 0xd8b06a, wall: 0xe4572e, shape: box(L, W, 9) });
  map({ id: 'peanut', name: 'Peanut', floor: 0xdc9f2e, wall: 0x7b4b2a, shape: [...arc(16.5, 0, 19.5, -PI + dip, PI - dip, 40), ...arc(-16.5, 0, 19.5, dip, PI * 2 - dip, 40)], bumps: [[0, 10.8, 2.1], [0, -10.8, 2.1]] });
  map({ id: 'eye', name: 'Eye', floor: 0x7fc09c, wall: 0x2f9e5b, shape: box(L, W, 19.4), walls: [...line(eye), ...line(eye.map(([x, z]) => [x, -z]))] });
  map({ id: 'zigzag', name: 'Zigzag', floor: 0xdd8aa8, wall: 0xb83a6b, shape: box(L, W, 5), walls: [[-12, -W, -12, 4], [12, W, 12, -4]] });
  map({ id: 'pinball', name: 'Pinball', floor: 0x86abe0, wall: 0x2a5fb0, shape: box(L, W, 13), bumps: [[0, 9, 2.1], [0, -9, 2.1], [19, 11.5, 1.7], [19, -11.5, 1.7], [-19, 11.5, 1.7], [-19, -11.5, 1.7]] });
  map({ id: 'lanes', name: 'Lanes', floor: 0xb3bfa0, wall: 0x173a40, shape: box(L, W, 5), walls: [[-15, 8, 15, 8], [-15, -8, 15, -8]], belts: [[-8, 10, 8, 18, 30], [-8, -18, 8, -10, -30]] });
  map({ id: 'pits', name: 'Pits', floor: 0xd07f4c, wall: 0x8a3b2a, shape: box(L, W, 9), pits: [[6, 6, 12, 10], [-12, 6, -6, 10], [6, -10, 12, -6], [-12, -10, -6, -6]] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
