// The maps: one flat floor in one colour, thick walls, one idea each. Everything a map is made of is in the list at the bottom.
//   shape: outline points; walls: [x1,z1,x2,z2] lines inside; bumps: [x,z,r] springy posts; pits: [x1,z1,x2,z2] holes; belts: [x1,z1,x2,z2,push, down?] strips that push along x, or along z when the last one is true. Pits and belts sit on whole hatches (even numbers).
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
    const belts = (m.belts || []).map(b => [b, [TT.FLAT, ICE].map(f => Object.assign({}, f, b[5] ? { gz: b[4] } : { gx: b[4] }))]);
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
  // turn: the same thing again half a turn round, so both sides are alike; four: mirrored into all four quarters.
  const turn = l => [...l, ...l.map(q => q.length === 3 ? [-q[0], -q[1], q[2]] : q.map(n => -n))], four = l => l.flatMap(q => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => q.length === 3 ? [q[0] * a, q[1] * b, q[2]] : [q[0] * a, q[1] * b, q[2] * a, q[3] * b])), holes = l => l.map(([a, b, c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]);
  const rim = f => { const n = 44, top = Array.from({ length: n + 1 }, (_, i) => { const x = L - 2 * L * i / n; return [x, f(x)]; }); return [...top, ...top.map(([x, z]) => [-x, -z])]; }; // a wavy long side, f(x) from the middle line
  const cut = (x, w, k) => Math.abs(x) > L - k ? w - k + Math.sqrt(Math.max(0, k * k - (Math.abs(x) - L + k) ** 2)) : w; // round the ends off
  map({ id: 'plus', name: 'Plus', floor: 0xd9826b, wall: 0x3c6e71, shape: [[19, W], [-19, W], [-19, 11.5], [-L, 11.5], [-L, -11.5], [-19, -11.5], [-19, -W], [19, -W], [19, -11.5], [L, -11.5], [L, 11.5], [19, 11.5]] });
  map({ id: 'waist', name: 'Waist', floor: 0x8fc1b5, wall: 0xa6472f, shape: [[L, 13], [28, W], [18, W], [3, 9.5], [-3, 9.5], [-18, W], [-28, W], [-L, 13], [-L, -13], [-28, -W], [-18, -W], [-3, -9.5], [3, -9.5], [18, -W], [28, -W], [L, -13]] });
  map({ id: 'nut', name: 'Nut', floor: 0xb9b48c, wall: 0x4a5a2b, shape: [[L, 10], [26, W], [-26, W], [-L, 10], [-L, -10], [-26, -W], [26, -W], [L, -10]], bumps: [[0, 13, 3], [0, -13, 3]] });
  map({ id: 'forest', name: 'Forest', floor: 0x9dbf7a, wall: 0x2d5a34, shape: box(L, W, 11), bumps: four([[5.5, 7.5, 1.1], [20, 7.5, 1.1], [13, 5, 1.1], [8, 14.5, 1.1], [21.5, 14.5, 1.1]]) });
  map({ id: 'gates', name: 'Gates', floor: 0xe0b98a, wall: 0x6a3f73, shape: box(L, W, 5), walls: four([[11, W, 11, 13.5], [11, 8, 11, 3.6]]) });
  map({ id: 'bricks', name: 'Bricks', floor: 0xc98a6a, wall: 0x7c2f24, shape: box(L, W, 5), walls: [...four([[4, 13.5, 11, 13.5], [18, 13.5, 24, 13.5], [12, 7, 19, 7]]), [-3.5, 7, 3.5, 7], [-3.5, -7, 3.5, -7]] });
  map({ id: 'star', name: 'Star', floor: 0xe3c55e, wall: 0x1f6f78, shape: box(L, W, 14), walls: four([[6, 5, 13.5, 10.5]]) });
  map({ id: 'pinwheel', name: 'Pinwheel', floor: 0x9ccbd6, wall: 0xc2542d, shape: box(L, W, 16), walls: turn([[5, 4.5, 16, 4.5], [-4.5, 5, -4.5, 14]]) });
  map({ id: 'current', name: 'Current', floor: 0x7fb7c9, wall: 0x1d4e6b, shape: box(L, W, 9), belts: [[-16, -16, -10, 16, 30, true], [10, -16, 16, 16, -30, true]] });
  map({ id: 'whirl', name: 'Whirl', floor: 0xa9d0b8, wall: 0x2b6a5a, shape: box(L, W, 15), belts: [[-12, 8, 12, 14, 30], [-12, -14, 12, -8, -30], [-20, -8, -14, 8, 30, true], [14, -8, 20, 8, -30, true]] });
  map({ id: 'bridge', name: 'Bridge', floor: 0xd9a05b, wall: 0x5b3a29, shape: box(L, W, 7), pits: holes([[-4, 6, 4, 14], [-4, -14, 4, -6]]) });
  map({ id: 'pool', name: 'Pool', floor: 0x5fae83, wall: 0x7a4a26, shape: box(L, W, 3), pits: holes([...four([[30, 14, 34, 18]]), [-2, 14, 2, 18], [-2, -18, 2, -14]]) });
  map({ id: 'cheese', name: 'Cheese', floor: 0xf0cf6b, wall: 0xb8791f, shape: box(L, W, 11), pits: holes([...four([[18, 6, 22, 10]]), ...turn([[4, 6, 8, 10], [-8, 12, -4, 16], [8, 14, 12, 18]])]) });
  map({ id: 'funnel', name: 'Funnel', floor: 0xcfa7b8, wall: 0x7d3350, shape: box(L, W, 9), walls: four([[12, 15.5, 22, 7.5]]) });
  map({ id: 'moons', name: 'Moons', floor: 0xb8b4d2, wall: 0x4b4a7a, shape: box(L, W, 19.4), walls: [...line(arc(0, 0, 11.5, -PI * .32, PI * .32, 12)), ...line(arc(0, 0, 11.5, PI * .68, PI * 1.32, 12))] });
  map({ id: 'wave', name: 'Wave', floor: 0x86c5cf, wall: 0x22638a, shape: rim(x => cut(x, 17.2, 10) + (Math.abs(x) > L - 10 ? 0 : 2.3 * Math.cos((x + 13) * PI / 13) * Math.min(1, (L - 10 - Math.abs(x)) / 5))) });
  map({ id: 'cloud', name: 'Cloud', floor: 0xa9bfc9, wall: 0x5f8296, shape: [...arc(26, 0, 10, -PI * .39, PI * .39, 9), ...arc(20.2, 10.2, 9.2, PI * .06, PI * .78, 9), ...arc(0, 9, 10.4, PI * .13, PI * .87, 11), ...arc(-20.2, 10.2, 9.2, PI * .22, PI * .94, 9), ...arc(-26, 0, 10, PI * .61, PI * 1.39, 9), ...arc(-20.2, -10.2, 9.2, PI * 1.06, PI * 1.78, 9), ...arc(0, -9, 10.4, PI * 1.13, PI * 1.87, 11), ...arc(20.2, -10.2, 9.2, PI * 1.22, PI * 1.94, 9)] });
  map({ id: 'bolt', name: 'Bolt', floor: 0xe7b84a, wall: 0x3d3a5c, shape: [[L, W], [-12, W], [-19, 9.5], [-L, 9.5], [-L, -W], [12, -W], [19, -9.5], [L, -9.5]] });
  map({ id: 'guards', name: 'Guards', floor: 0xc3c9a1, wall: 0x8c3b3b, shape: box(L, W, 13), bumps: [[14.5, 0, 3], [-14.5, 0, 3], [0, 13, 2.2], [0, -13, 2.2]] });
  map({ id: 'comb', name: 'Comb', floor: 0xe09a7a, wall: 0x2f5d62, shape: box(L, W, 5), walls: turn([[-18, W, -18, 9], [-6, W, -6, 9], [6, W, 6, 9], [18, W, 18, 9]]) });
})(typeof globalThis !== 'undefined' ? globalThis : this);
