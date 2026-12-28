// The maps: one flat floor of one stuff in one colour, thick walls, one idea each. Everything a map is made of is in the list at the bottom; the stranger shapes are in weird.js.
//   shape: outline points; walls: [x1,z1,x2,z2] lines inside; bumps: [x,z,r] springy posts; pits: [x1,z1,x2,z2] holes; belts: [x1,z1,x2,z2,push, down?] strips that push along x, or along z when the last one is true. Pits and belts sit on whole hatches (even numbers).
// Every map here keeps the same two goals, so every game, hockey too, works on all of them.
(function (g) {
  const TT = g.TT, B = TT.ROOM, L = 36, W = 19.5, MOUTH = 7.6, GX = 25.5, D = 7.6, NC = 2.8; // half length, half width, half goal mouth, goal line, goal depth, goal's back corner radius
  const ICE = Object.assign({}, TT.FLAT, { slip: .2 }), arc = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const q = a + (b - a) * i / n; return [x + r * Math.cos(q), z + r * Math.sin(q)]; }), PI = Math.PI;
  const box = (l, w, c) => [...arc(l - c, w - c, c, 0, PI / 2, 8), ...arc(-l + c, w - c, c, PI / 2, PI, 8), ...arc(-l + c, -w + c, c, PI, PI * 1.5, 8), ...arc(l - c, -w + c, c, PI * 1.5, PI * 2, 8)];
  const line = (p, shut) => p.slice(shut ? 0 : 1).map((q, i) => { const o = shut ? p[(i + p.length - 1) % p.length] : p[i]; return [o[0], o[1], q[0], q[1]]; }).filter(s => Math.hypot(s[0] - s[2], s[1] - s[3]) > .01);
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const within = (l, x, z) => (l || []).find(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
  // ---------- shapes: a map may be any region, given as a distance: below 0 is floor, above it is not ----------
  const S = TT.shapes = { arc, line, box, PI, L, W };
  S.poly = p => { p = p.filter((q, i, l) => { const o = l[(i + l.length - 1) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > .01; }); return (x, z) => { let d = 1e9, c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], u = TT.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - a[0] - dx * u, ez = z - a[1] - dz * u; d = Math.min(d, ex * ex + ez * ez); if ((b[1] > z) !== (a[1] > z) && x < (a[0] - b[0]) * (z - b[1]) / (a[1] - b[1]) + b[0]) c = !c; } return c ? -Math.sqrt(d) : Math.sqrt(d); }; };
  S.disc = (x, z, r) => (X, Z) => Math.hypot(X - x, Z - z) - r;
  S.oval = (x, z, a, b, turn) => { const c = Math.cos(turn || 0), s = Math.sin(turn || 0); return (X, Z) => { const u = (X - x) * c + (Z - z) * s, v = (Z - z) * c - (X - x) * s, k = Math.hypot(u / a, v / b), q = Math.hypot(u / a / a, v / b / b); return q < 1e-6 ? -Math.min(a, b) : k * (k - 1) / q; }; };
  S.rect = (x, z, a, b, r, turn) => { const c = Math.cos(turn || 0), s = Math.sin(turn || 0); r = r || 0; return (X, Z) => { const u = Math.abs((X - x) * c + (Z - z) * s) - a + r, v = Math.abs((Z - z) * c - (X - x) * s) - b + r; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r; }; };
  S.stroke = (p, r, shut) => { const l = p.slice(shut ? 0 : 1).map((q, i) => [shut ? p[(i + p.length - 1) % p.length] : p[i], q]); return (X, Z) => { let d = 1e9; for (const [a, b] of l) { const dx = b[0] - a[0], dz = b[1] - a[1], u = TT.clamp(((X - a[0]) * dx + (Z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = X - a[0] - dx * u, ez = Z - a[1] - dz * u; d = Math.min(d, ex * ex + ez * ez); } return Math.sqrt(d) - r; }; };
  S.any = (...f) => (x, z) => { let d = 1e9; for (const q of f) d = Math.min(d, q(x, z)); return d; };
  S.less = (f, ...o) => (x, z) => { let d = f(x, z); for (const q of o) d = Math.max(d, -q(x, z)); return d; };
  S.melt = (k, ...f) => (x, z) => { let d = f[0](x, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, z), h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k / 4; } return d; }; // like any, with the inner corners filled round
  S.flip = (f, z) => (X, Z) => Math.min(f(X, Z), f(-X, z ? -Z : Z)); // and its mirror image; z: turned half round instead
  // The edges of a region as closed loops: [{out: points, holes: [points]}]. Outlines and holes run opposite ways round.
  // out: that far outside the region instead (less than 0: inside). A region is measured once and remembered, since every rim and strip asks again.
  const measured = new WeakMap();
  S.loops = (f, step, out) => {
    const q = step || .7, X0 = -40 * B, Z0 = -23.5 * B, nx = Math.round(-2 * X0 / q), nz = Math.round(-2 * Z0 / q), v = new Float32Array((nx + 1) * (nz + 1)), at = (i, k) => v[i * (nz + 1) + k];
    let had = step ? null : measured.get(f); if (!had) { had = new Float64Array(v.length); for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) had[i * (nz + 1) + k] = f(X0 + i * q, Z0 + k * q); if (!step) measured.set(f, had); }
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { let d = had[i * (nz + 1) + k] - (out || 0); if (Math.abs(d) < 1e-5) d = 1e-5; v[i * (nz + 1) + k] = i && k && i < nx && k < nz ? d : Math.max(d, .01); }
    const next = new Map(), mix = (ax, az, a, bx, bz, b) => { const u = a / (a - b); return [ax + (bx - ax) * u, az + (bz - az) * u]; };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const c = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], low = c[0] < 0; if (low === c[1] < 0 && low === c[2] < 0 && low === c[3] < 0) continue; // no edge here
      const P = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => [X0 + a * q, Z0 + b * q]), cut = [];
      for (let e = 0; e < 4; e++) { const g = (e + 1) % 4, id = [i * 2 + (e & 1 ? (e === 1 ? 2 : 0) : 1), k * 2 + (e & 1 ? 1 : e ? 2 : 0)]; /* the name of this side of the square, shared with its neighbour */ if ((c[e] < 0) !== (c[g] < 0)) cut.push([c[e] < 0, mix(...(e < 2 ? [...P[e], c[e], ...P[g], c[g]] : [...P[g], c[g], ...P[e], c[e]])), id[0] * 1000 + id[1]]); }
      const link = (a, b) => { if (a[0]) next.set(a[2], [a[1], b[2]]); else next.set(b[2], [b[1], a[2]]); };
      if (cut.length === 2) link(cut[0], cut[1]); else if (cut.length === 4) { const mid = (c[0] + c[1] + c[2] + c[3]) < 0; if (mid === cut[0][0]) { link(cut[0], cut[1]); link(cut[2], cut[3]); } else { link(cut[1], cut[2]); link(cut[3], cut[0]); } }
    }
    const all = []; while (next.size) { let [k, e] = next.entries().next().value; const p = []; while (e) { next.delete(k); p.push(e[0]); k = e[1]; e = next.get(k); } if (p.length > 5) all.push(thin(p)); }
    const size = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2, big = all.length ? Math.sign(size(all.reduce((a, b) => (Math.abs(size(b)) > Math.abs(size(a)) ? b : a)))) : 1;
    const lands = all.filter(p => size(p) * big > .3).map(p => ({ out: p, holes: [] })); for (const h of all) if (size(h) * big < -.3) { let best = null; for (const o of lands) if (inside(o.out, h[0][0], h[0][1]) && (!best || Math.abs(size(o.out)) < Math.abs(size(best.out)))) best = o; if (best) best.holes.push(h); }
    return lands;
  };
  // The strip between two distances from a region's edge, however thin: from a to b outside it (less than 0: inside).
  S.band = (f, a, b) => {
    const far = S.loops(f, 0, b), by = S.loops(f, 0, a), has = (o, h) => inside(o, h[0][0], h[0][1]);
    return [...far.map(o => ({ out: o.out, holes: by.filter(q => has(o.out, q.out)).map(q => q.out) })), ...by.flatMap(q => q.holes.map(h => ({ out: h, holes: far.flatMap(o => o.holes).filter(k => has(h, k)) })))];
  };
  function thin(p) { // drop points that lie on a line anyway
    const keep = new Uint8Array(p.length), off = (a, b, q) => { const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1; return Math.abs((q[0] - a[0]) * dz - (q[1] - a[1]) * dx) / n; };
    let far = 0; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]) > Math.hypot(p[far][0] - p[0][0], p[far][1] - p[0][1])) far = i; keep[0] = keep[far] = 1;
    const go = (a, b) => { let m = -1, md = .035; for (let i = a + 1; i < b; i++) { const d = off(p[a], p[b % p.length], p[i]); if (d > md) { md = d; m = i; } } if (m > 0) { keep[m] = 1; go(a, m); go(m, b); } }; go(0, far); go(far, p.length); return p.filter((_, i) => keep[i]);
  }
  // ---------- one map ----------
  // area: a distance as above (or shape: outline points). holes: [x,z,r] round pits. ice, mud: [x,z,r] or [x1,z1,x2,z2]. discs: [x,z,r,turn] floor that goes round. spins: [x,z,reach,turn,arms] bars that go round.
  // slides: [x1,z1,x2,z2,dx,dz,secs,start] walls that go to and fro. springs: [x,z,r] throw a car up and over. tunnels: [x,z,x2,z2]: in at one, out at the other, going the same way.
  // rubber: walls that throw a car back. goal: [x,z] of the right-hand one, the left is half a turn round; false: no goals here. mid: where a puck is dropped, when the middle is not floor.
  const near = (q, x, z, more) => (q.length === 3 ? Math.hypot(x - q[0], z - q[1]) < q[2] + (more || 0) : x > q[0] - (more || 0) && x < q[2] + (more || 0) && z > q[1] - (more || 0) && z < q[3] + (more || 0)), any = (l, x, z) => { if (l) for (const q of l) if (near(q, x, z)) return true; return false; };
  const toSeg = (x, z, a, b, c, d) => { const dx = c - a, dz = d - b, u = TT.clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a - dx * u, z - b - dz * u); };
  // Maps are drawn on a plan 72 by 39 and built TT.ROOM times that. Places and widths grow; turning floors and swinging bars slow down, so their rims do not get too fast.
  function grow(m) {
    const by = (k, ...at) => l => l && l.map(q => q.map((n, i) => (at.includes(i) ? n * k : n))), area = m.area, all = l => l && l.map(q => q.map(n => n * B));
    if (area) m.area = (x, z) => B * area(x / B, z / B);
    for (const k of ['shape', 'walls', 'bumps', 'pits', 'holes', 'ice', 'mud', 'rubber', 'tunnels']) if (m[k]) m[k] = all(m[k]); for (const k of ['mid', 'goal']) if (m[k]) m[k] = m[k].map(n => n * B);
    m.belts = by(B, 0, 1, 2, 3)(m.belts); m.springs = (m.springs || []).length ? m.springs.map(([x, z, r]) => [x * B, z * B, r * 1.3]) : m.springs;
    if (m.discs) m.discs = m.discs.map(([x, z, r, v]) => [x * B, z * B, r * B, v / 1.4]); if (m.spins) m.spins = m.spins.map(([x, z, r, v, n]) => [x * B, z * B, r * B, v / 1.4, n]);
    if (m.slides) m.slides = m.slides.map(([a, b, c, d, dx, dz, secs, off]) => [a * B, b * B, c * B, d * B, dx * B, dz * B, secs * 1.3, off]);
  }
  function map(m) { // m.only: the games it is for; m.mouth: its own half goal mouth
    grow(m); const GOAL = m.mouth || MOUTH;
    if (m.shape) m.shape = m.shape.filter((q, i, l) => { const o = l[(i + l.length - 1) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > .01; });
    m.area = m.area || S.poly(m.shape); const area = m.area, g0 = m.goal === false ? null : m.goal || [GX * B, 0], gx = g0 ? g0[0] : GX * B, gz = g0 ? g0[1] : 0;
    const pit = (x, z) => within(m.pits, x, z) || any(m.holes, x, z), solid = (x, z) => area(x, z) < 0 && !pit(x, z), nets = [];
    const seg = (q, kind, o) => Object.assign({ x1: q[0], z1: q[1], x2: q[2], z2: q[3], kind }, o);
    if (g0) for (const e of [-1, 1]) for (const s of [-1, 1]) { const back = arc(D - NC, GOAL - NC, NC, 0, PI / 2, 4).reverse(); for (const q of line([[0, GOAL], ...back, [D, 0]])) nets.push(seg([e * (gx + q[0]), e * gz + s * q[1], e * (gx + q[2]), e * gz + s * q[3]], 'net', { bounce: .5 })); }
    const belts = (m.belts || []).map(b => [b, [TT.FLAT, ICE].map(f => Object.assign({}, f, b[5] ? { gz: b[4] } : { gx: b[4] }))]);
    const MUD = Object.assign({}, TT.FLAT, { trac: .42, mud: true }), SLICK = Object.assign({}, TT.FLAT, { slip: .86, trac: .8, ice: true });
    let rims = null, spots = null; const loops = () => rims || (rims = m.shape ? [{ out: m.shape, holes: [] }] : S.loops(area)); m.loops = loops;
    const bars = (m.spins || []).flatMap((q, i) => Array.from({ length: q[4] || 2 }, (_, k) => [i, k * 2 * PI / (q[4] || 2)]));
    const clear = (x, z) => { let d = -area(x, z); for (const q of m.walls || []) d = Math.min(d, toSeg(x, z, ...q) - .5); for (const q of m.rubber || []) d = Math.min(d, toSeg(x, z, ...q) - .5); for (const q of m.bumps || []) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2]); for (const q of m.holes || []) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2]); for (const q of m.pits || []) if (near(q, x, z, 2.4)) d = Math.min(d, 2); for (const q of m.spins || []) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2] - .5); for (const q of m.springs || []) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2]); for (const q of m.tunnels || []) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - 1.6, Math.hypot(x - q[2], z - q[3]) - 1.6); for (const q of m.slides || []) for (const u of [-1, 0, 1]) d = Math.min(d, toSeg(x, z, q[0] + q[4] * u, q[1] + q[5] * u, q[2] + q[4] * u, q[3] + q[5] * u) - .5); return d; }; m.clear = clear;
    // Starting spots, four a side: the usual ones when they are free, else the roomiest, spread out.
    function starts() {
      if (spots) return spots; const usual = [[8, 0], [21, 0], [14, 12], [14, -12]].map(q => q.map(n => n * B)), fine = (x, z) => solid(x, z) && clear(x, z) > 2.7; if (usual.every(([x, z]) => fine(x, z) && fine(-x, z))) return (spots = [usual, usual.map(([x, z]) => [-x, z])]);
      const pickN = ok => { const l = []; for (let x = 3; x < L; x += 1) for (let z = -W + 1; z < W; z += 1) if (ok(x * B, z * B)) l.push([x * B, z * B]); const got = []; while (got.length < 4 && l.length) { let best = null, bs = -1e9; for (const q of l) { const s = Math.min(11, ...got.map(o => Math.hypot(o[0] - q[0], o[1] - q[1]) / B)) * 2 - Math.abs(q[0] / B - 15) * .25 - Math.abs(q[1]) / B * .1 + Math.min(4, clear(q[0], q[1])); if (s > bs) { bs = s; best = q; } } got.push(best); } return got; };
      for (const k of [1, -1]) { const r = pickN((x, z) => fine(x, z) && fine(-x, z * k)); if (r.length === 4 && r.every((a, i) => r.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 5.4))) return (spots = [r, r.map(([x, z]) => [-x, z * k])]); }
      return (spots = [pickN(fine), pickN((x, z) => fine(-x, z)).map(([x, z]) => [-x, z])]);
    }
    m.starts = starts;
    const mid = m.mid || [0, 0], def = {
      id: m.id, name: m.name, plain: m, odd: !!m.odd, only: m.only, size: 19, radius: 34 * B, mid: w => (mid[1] && w.rnd() < .5 ? [-mid[0], -mid[1]] : mid),
      get frame() { let x = 0, z = 0; for (const o of loops()) for (const q of o.out) { x = Math.max(x, Math.abs(q[0])); z = Math.max(z, Math.abs(q[1])); } const f = { x: Math.max(20 * B, x + 1), z: z + .9 }; Object.defineProperty(def, 'frame', { value: f }); return f; },
      has: solid, solid: (w, x, z) => !w.mode.openEdge && solid(x, z), // the floor runs right up to a curved wall, not just to the last whole hatch
      hole: m.holes ? (x, z) => any(m.holes, x, z) : null,
      floor(w, x, z) {
        const ice = w.mode.id === 'hockey' ? 1 : 0, b = belts.length && belts.find(q => within([q[0]], x, z)); if (b) return b[1][ice];
        if (m.discs) for (const [cx, cz, r, turn] of m.discs) if (Math.hypot(x - cx, z - cz) < r) return Object.assign({}, ice ? ICE : TT.FLAT, { vx: -turn * (z - cz), vz: turn * (x - cx) });
        if (!ice) { if (any(m.ice, x, z)) return SLICK; if (any(m.mud, x, z)) return MUD; } return ice ? ICE : TT.FLAT;
      },
      goals: g0 ? () => [{ x: -gx, z: -gz, w: GOAL * 2, axis: 'x', depth: D }, { x: gx, z: gz, w: GOAL * 2, axis: 'x', depth: D }] : null,
      walls: open => [...(open ? [] : loops().flatMap(o => [o.out, ...o.holes]).flatMap(p => line(p, true)).map(q => seg(q, 'edge', { hop: 4.6 }))), ...(m.walls || []).map(q => seg(q, 'wall', { r: .5 })), ...(m.rubber || []).map(q => seg(q, 'rubber', { r: .5, bounce: 1.3 })), ...(m.bumps || []).map(([x, z, r]) => ({ x1: x, z1: z, x2: x, z2: z, r, bounce: 1.35, kind: 'bump' }))],
      init(w) {
        if (g0 && (w.mode.id === 'hockey' || w.mode.id === 'ball')) w.walls.push(...nets.map(s => Object.assign({ r: .3 }, s)));
        w.a.move = []; const still = { bounce: .8, vx: 0, vz: 0, r: .55 };
        for (const [i, off] of bars) for (let k = 0; k < 3; k++) w.a.move.push(Object.assign({ kind: 'spin', i, off, k }, still)); (m.slides || []).forEach((q, i) => w.a.move.push(Object.assign({ kind: 'slide', i }, still)));
        w.a.turn = 0; def.shift(w); w.walls.push(...w.a.move);
      },
      shift(w) { // put the moving walls where they are at this moment
        const T = w.a.turn; for (const s of w.a.move) {
          if (s.kind === 'spin') { const [x, z, R, v] = m.spins[s.i], a = s.off + T * v, c = Math.cos(a), n = Math.sin(a), p = R * s.k / 3, q = R * (s.k + 1) / 3, h = (p + q) / 2 * v; s.x1 = x + c * p; s.z1 = z + n * p; s.x2 = x + c * q; s.z2 = z + n * q; s.vx = -n * h; s.vz = c * h; }
          else { const [a, b, c, d, dx, dz, secs, off] = m.slides[s.i], q = (T / secs + (off || 0)) * 2 * PI, u = Math.sin(q), y = Math.cos(q) * 2 * PI / secs; s.x1 = a + dx * u; s.z1 = b + dz * u; s.x2 = c + dx * u; s.z2 = d + dz * u; s.vx = dx * y || 1e-9; s.vz = dz * y; }
        }
      },
      // How risky a spot is within the next half second: only moving walls are. Bots read this.
      danger: m.spins || m.slides ? (w, x, z) => { let d = 9; for (const s of w.a.move) for (const u of [0, .35]) d = Math.min(d, toSeg(x - s.vx * u, z - s.vz * u, s.x1, s.z1, s.x2, s.z2)); return d > 2.6 ? 0 : Math.min(1, (2.6 - d) / 1.6); } : undefined,
      spawn(i, n, team) { const k = i >> 1, side = team === 0 || team === 1 ? team : i % 2, l = starts()[side ? 0 : 1], q = l[k % l.length] || mid; return { x: q[0], z: q[1], a: side ? PI : 0 }; }
    };
    if (g0) def.rink = { L: L * B, W: W * B, C: 7 * B, GOAL, GX: gx, GZ: gz, D, NC };
    if (m.spins || m.slides || m.springs || m.tunnels) def.step = (w, dt, waiting) => {
      if (w.a.move.length) { w.a.turn += dt; def.shift(w); } if (waiting) return;
      if (m.springs) { for (const t of w.tubs) if (t.state === 'drive' && t.y <= .02 && t.vy <= 0 && any(m.springs, t.x, t.z) && !(t.fx.tangle > 0)) { t.y = .03; t.vy = 12.5; w.emit('spring', { id: t.id, x: t.x, z: t.z }); } for (const p of w.props) if (p.kind === 'ball' && p.y <= .02 && any(m.springs, p.x, p.z)) { p.y = .03; p.vy = 12; } }
      if (m.tunnels) for (const t of w.tubs) {
        if (t.state !== 'drive' || t.y > 1) continue; let at = null; for (const q of m.tunnels) for (const [a, b, c, d] of [q, [q[2], q[3], q[0], q[1]]]) if (Math.hypot(t.x - a, t.z - b) < (t.tun ? 3.2 : 2.1)) at = [a, b, c, d];
        if (!at) t.tun = false; else if (!t.tun) { t.tun = true; w.emit('tunnel', { id: t.id, x: t.x, z: t.z, x2: at[2], z2: at[3] }); t.ox = t.x = at[2] + (t.x - at[0]) * .4; t.oz = t.z = at[3] + (t.z - at[1]) * .4; t.safe = Math.max(t.safe, .4); }
      }
    };
    TT.arena(def);
  }
  S.map = map;
  const eye = arc(0, 0, 9.4, PI * .2, PI * .8, 12), dip = Math.acos(16.5 / 19.5);
  map({ id: 'slab', name: 'Slab', mat: 'wood', floor: 0xd8b06a, wall: 0xe4572e, shape: box(L, W, 9) });
  map({ id: 'peanut', name: 'Peanut', mat: 'rubber', floor: 0xdc9f2e, wall: 0x7b4b2a, shape: [...arc(16.5, 0, 19.5, -PI + dip, PI - dip, 40), ...arc(-16.5, 0, 19.5, dip, PI * 2 - dip, 40)], bumps: [[0, 10.8, 2.1], [0, -10.8, 2.1]] });
  map({ id: 'eye', name: 'Eye', mat: 'turf', floor: 0x7fc09c, wall: 0x2f9e5b, shape: box(L, W, 19.4), walls: [...line(eye), ...line(eye.map(([x, z]) => [x, -z]))] });
  map({ id: 'zigzag', name: 'Zigzag', mat: 'rubber', floor: 0xdd8aa8, wall: 0xb83a6b, shape: box(L, W, 5), walls: [[-12, -W, -12, 4], [12, W, 12, -4]] });
  map({ id: 'pinball', name: 'Pinball', mat: 'metal', floor: 0x86abe0, wall: 0x2a5fb0, shape: box(L, W, 13), bumps: [[0, 9, 2.1], [0, -9, 2.1], [19, 11.5, 1.7], [19, -11.5, 1.7], [-19, 11.5, 1.7], [-19, -11.5, 1.7]] });
  map({ id: 'lanes', name: 'Lanes', mat: 'asphalt', floor: 0xb3bfa0, wall: 0x173a40, shape: box(L, W, 5), walls: [[-15, 8, 15, 8], [-15, -8, 15, -8]], belts: [[-8, 10, 8, 18, 30], [-8, -18, 8, -10, -30]] });
  map({ id: 'pits', name: 'Pits', mat: 'concrete', floor: 0xd07f4c, wall: 0x8a3b2a, shape: box(L, W, 9), pits: [[6, 6, 12, 10], [-12, 6, -6, 10], [6, -10, 12, -6], [-12, -10, -6, -6]] });
  // turn: the same thing again half a turn round, so both sides are alike; four: mirrored into all four quarters.
  const turn = l => [...l, ...l.map(q => q.length === 3 ? [-q[0], -q[1], q[2]] : q.map(n => -n))], four = l => l.flatMap(q => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => q.length === 3 ? [q[0] * a, q[1] * b, q[2]] : [q[0] * a, q[1] * b, q[2] * a, q[3] * b])), holes = l => l.map(([a, b, c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]);
  const rim = f => { const n = 44, top = Array.from({ length: n + 1 }, (_, i) => { const x = L - 2 * L * i / n; return [x, f(x)]; }); return [...top, ...top.map(([x, z]) => [-x, -z])]; }; // a wavy long side, f(x) from the middle line
  const cut = (x, w, k) => Math.abs(x) > L - k ? w - k + Math.sqrt(Math.max(0, k * k - (Math.abs(x) - L + k) ** 2)) : w; // round the ends off
  map({ id: 'plus', name: 'Plus', mat: 'tile', floor: 0xd9826b, wall: 0x3c6e71, shape: [[19, W], [-19, W], [-19, 11.5], [-L, 11.5], [-L, -11.5], [-19, -11.5], [-19, -W], [19, -W], [19, -11.5], [L, -11.5], [L, 11.5], [19, 11.5]] });
  map({ id: 'waist', name: 'Waist', mat: 'terrazzo', floor: 0x8fc1b5, wall: 0xa6472f, shape: [[L, 13], [28, W], [18, W], [3, 9.5], [-3, 9.5], [-18, W], [-28, W], [-L, 13], [-L, -13], [-28, -W], [-18, -W], [-3, -9.5], [3, -9.5], [18, -W], [28, -W], [L, -13]] });
  map({ id: 'nut', name: 'Nut', mat: 'sand', floor: 0xb9b48c, wall: 0x4a5a2b, shape: [[L, 10], [26, W], [-26, W], [-L, 10], [-L, -10], [-26, -W], [26, -W], [L, -10]], bumps: [[0, 13, 3], [0, -13, 3]] });
  map({ id: 'forest', name: 'Forest', mat: 'turf', floor: 0x9dbf7a, wall: 0x2d5a34, shape: box(L, W, 11), bumps: four([[5.5, 7.5, 1.1], [20, 7.5, 1.1], [13, 5, 1.1], [8, 14.5, 1.1], [21.5, 14.5, 1.1]]) });
  map({ id: 'gates', name: 'Gates', mat: 'wood', floor: 0xe0b98a, wall: 0x6a3f73, shape: box(L, W, 5), walls: four([[11, W, 11, 13.5], [11, 8, 11, 3.6]]) });
  map({ id: 'bricks', name: 'Bricks', mat: 'concrete', floor: 0xc98a6a, wall: 0x7c2f24, shape: box(L, W, 5), walls: [...four([[4, 13.5, 11, 13.5], [18, 13.5, 24, 13.5], [12, 7, 19, 7]]), [-3.5, 7, 3.5, 7], [-3.5, -7, 3.5, -7]] });
  map({ id: 'star', name: 'Star', mat: 'sand', floor: 0xe3c55e, wall: 0x1f6f78, shape: box(L, W, 14), walls: four([[6, 5, 13.5, 10.5]]) });
  map({ id: 'pinwheel', name: 'Pinwheel', mat: 'terrazzo', floor: 0x9ccbd6, wall: 0xc2542d, shape: box(L, W, 16), walls: turn([[5, 4.5, 16, 4.5], [-4.5, 5, -4.5, 14]]) });
  map({ id: 'current', name: 'Current', mat: 'tile', floor: 0x7fb7c9, wall: 0x1d4e6b, shape: box(L, W, 9), belts: [[-16, -16, -10, 16, 30, true], [10, -16, 16, 16, -30, true]] });
  map({ id: 'whirl', name: 'Whirl', mat: 'rubber', floor: 0xa9d0b8, wall: 0x2b6a5a, shape: box(L, W, 15), belts: [[-12, 8, 12, 14, 30], [-12, -14, 12, -8, -30], [-20, -8, -14, 8, 30, true], [14, -8, 20, 8, -30, true]] });
  map({ id: 'bridge', name: 'Bridge', mat: 'wood', floor: 0xd9a05b, wall: 0x5b3a29, shape: box(L, W, 7), pits: holes([[-4, 6, 4, 14], [-4, -14, 4, -6]]) });
  map({ id: 'pool', name: 'Pool', mat: 'turf', floor: 0x5fae83, wall: 0x7a4a26, shape: box(L, W, 3), holes: [...four([[33.4, 16.9, 2.2]]), [0, 17.4, 2], [0, -17.4, 2]] });
  map({ id: 'cheese', name: 'Cheese', mat: 'rubber', floor: 0xf0cf6b, wall: 0xb8791f, shape: box(L, W, 11), holes: [...four([[20, 8.4, 2.4]]), ...turn([[5.4, 8.6, 3.1], [-7, 14.4, 1.8], [11.6, 15, 1.7]])] });
  map({ id: 'funnel', name: 'Funnel', mat: 'terrazzo', floor: 0xcfa7b8, wall: 0x7d3350, shape: box(L, W, 9), walls: four([[12, 15.5, 22, 7.5]]) });
  map({ id: 'moons', name: 'Moons', mat: 'concrete', floor: 0xb8b4d2, wall: 0x4b4a7a, shape: box(L, W, 19.4), walls: [...line(arc(0, 0, 11.5, -PI * .32, PI * .32, 12)), ...line(arc(0, 0, 11.5, PI * .68, PI * 1.32, 12))] });
  map({ id: 'wave', name: 'Wave', mat: 'tile', floor: 0x86c5cf, wall: 0x22638a, shape: rim(x => cut(x, 17.2, 10) + (Math.abs(x) > L - 10 ? 0 : 2.3 * Math.cos((x + 13) * PI / 13) * Math.min(1, (L - 10 - Math.abs(x)) / 5))) });
  map({ id: 'cloud', name: 'Cloud', mat: 'terrazzo', floor: 0xa9bfc9, wall: 0x5f8296, shape: [...arc(26, 0, 10, -PI * .39, PI * .39, 9), ...arc(20.2, 10.2, 9.2, PI * .06, PI * .78, 9), ...arc(0, 9, 10.4, PI * .13, PI * .87, 11), ...arc(-20.2, 10.2, 9.2, PI * .22, PI * .94, 9), ...arc(-26, 0, 10, PI * .61, PI * 1.39, 9), ...arc(-20.2, -10.2, 9.2, PI * 1.06, PI * 1.78, 9), ...arc(0, -9, 10.4, PI * 1.13, PI * 1.87, 11), ...arc(20.2, -10.2, 9.2, PI * 1.22, PI * 1.94, 9)] });
  map({ id: 'bolt', name: 'Bolt', mat: 'metal', floor: 0xe7b84a, wall: 0x3d3a5c, shape: [[L, W], [-12, W], [-19, 9.5], [-L, 9.5], [-L, -W], [12, -W], [19, -9.5], [L, -9.5]] });
  map({ id: 'guards', name: 'Guards', mat: 'sand', floor: 0xc3c9a1, wall: 0x8c3b3b, shape: box(L, W, 13), bumps: [[14.5, 0, 3], [-14.5, 0, 3], [0, 13, 2.2], [0, -13, 2.2]] });
  map({ id: 'comb', name: 'Comb', mat: 'wood', floor: 0xe09a7a, wall: 0x2f5d62, shape: box(L, W, 5), walls: turn([[-18, W, -18, 9], [-6, W, -6, 9], [6, W, 6, 9], [18, W, 18, 9]]) });
})(typeof globalThis !== 'undefined' ? globalThis : this);
