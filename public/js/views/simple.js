// One look for every map: a slab of one material in one colour, a thick padded rim, and the moving parts. Shapes and parts are described in arenas/simple.js.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, PI = Math.PI, TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1], S = TT.shapes, still = matchMedia('(prefers-reduced-motion: reduce)');
  const pts = p => p.map(([x, z]) => new T.Vector2(x, -z)), solid = l => l.map(o => { const s = new T.Shape(pts(o.out)); s.holes = o.holes.map(h => new T.Path(pts(h))); return s; }); // shapes are drawn upright, then laid flat: z turns over
  const round = (x, z, r) => (r === undefined ? null : S.disc(x, z, r)), region = l => S.any(...l.map(q => (q.length === 3 ? round(...q) : S.rect((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2, .6))));
  const HOLE = [0x7b4fb5, 0x1f9d8f, 0xd1487c, 0xe08a1e]; // a colour for each pair of tunnels
  // Everything about a map that takes time to work out, kept from one match to the next.
  const drawn = []; // the last few maps stay drawn; older ones are drawn again when they come back
  function plan(m) {
    if (m.drawn) return m.drawn; const d = m.area, rim = S.loops((x, z) => { const q = d(x, z); return Math.max(-.3 - q, q - 1.1); }), foam = S.loops((x, z) => Math.abs(d(x, z) - 1.35) - .7, 1);
    const pit = m.holes || m.pits ? region([...(m.holes || []), ...(m.pits || [])]) : null, W = 320, H = 188, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), px = im.data, wc = [m.wall >> 16, m.wall >> 8 & 255, m.wall & 255];
    for (let i = 0; i < W; i++) for (let k = 0; k < H; k++) { // shade gathers where the floor meets a wall, and a pit wears a painted edge
      const X = (i + .5) / 4 - 40, Z = (k + .5) / 4 - 23.5, q = d(X, Z), o = (k * W + i) * 4; if (q > 1.2) continue; let near = -q; for (const s of m.walls || []) near = Math.min(near, seg(X, Z, s) - .5); for (const s of m.rubber || []) near = Math.min(near, seg(X, Z, s) - .5); for (const b of m.bumps || []) near = Math.min(near, Math.hypot(X - b[0], Z - b[1]) - b[2]);
      let a = .46 * Math.exp(-Math.max(0, near) * 1.5) + .05 * Math.max(0, Math.hypot(X / 36, Z / 20) - .55); const e = pit ? pit(X, Z) : 9; if (e < .55) { px[o] = wc[0]; px[o + 1] = wc[1]; px[o + 2] = wc[2]; a = e < -.12 ? 0 : .85 * Math.min(1, (.55 - e) * 5); } px[o + 3] = a * 255;
    }
    x.putImageData(im, 0, 0); const shade = new T.CanvasTexture(c); shade.encoding = T.sRGBEncoding; shade.anisotropy = 4;
    m.drawn = { rim, foam, shade }; drawn.push(m); if (drawn.length > 6) drawn.shift().drawn = null; return m.drawn;
  }
  const seg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], u = TT.clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - s[0] - dx * u, z - s[1] - dz * u); };
  let hazard = null; const stripes = () => { if (hazard) return hazard; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f2b632'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#173a40'; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 64); x.lineTo(o + 32, 64); x.lineTo(o + 96, 0); x.lineTo(o + 64, 0); x.fill(); } hazard = new T.CanvasTexture(c); hazard.encoding = T.sRGBEncoding; hazard.wrapS = hazard.wrapT = T.RepeatWrapping; hazard.repeat.set(.55, .55); hazard.keep = true; return hazard; };
  const lathe = (p, n) => new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), n || 40);
  const look = {
    ownWalls: true,
    build(v, w) {
      const m = w.arena.plain, G = v.arena, open = w.mode.openEdge, D = plan(m), kind = m.mat || 'concrete', skin = TT.surface(kind), wall = TT.mat(m.wall, { roughness: .5 }), light = TT.mat(new T.Color(m.wall).lerp(new T.Color(0xffffff), .28).getHex(), { roughness: .5 });
      const add = (geo, mat, x, y, z, par) => { const o = new T.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; (par || G).add(o); return o; };
      const flat = (shape, depth, top, mat, bev) => { const o = add(new T.ExtrudeGeometry(shape, bev ? { depth: depth - bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 6 } : { depth, bevelEnabled: false }), mat, 0, top - depth, 0); o.rotation.x = -PI / 2; return o; };
      const lay = (shape, mat, y) => { const o = add(new T.ShapeGeometry(shape, 24), mat, 0, y, 0); o.rotation.x = -PI / 2; o.castShadow = false; return o; };
      const mark = (shape, col, y, a) => { const o = lay(shape, new T.MeshBasicMaterial({ color: TT.col(col), transparent: true, opacity: a, depthWrite: false }), y); o.receiveShadow = false; return o; };
      const c = TT.col(m.floor), d = c.clone().multiplyScalar(.93); for (let i = 0; i < v.boards.count; i++) v.boards.setColorAt(i, ((v.cellList[i >> 2].key.split(',').reduce((a, b) => a + +b, 0)) & 1) ? c : d); v.boards.instanceColor.needsUpdate = true;
      const rounds = (m.holes || []).map(([x, z, r]) => new T.Path().absarc(x, -z, r, 0, PI * 2, true));
      if (!open) {
        const floor = TT.mat(m.floor, Object.assign({ map: skin, bumpMap: skin, bumpScale: kind === 'ice' || kind === 'terrazzo' ? .01 : .05 }, TT.SHEEN[kind])), s = solid(m.loops());
        for (const q of s) for (const [a, b, e, f] of m.pits || []) q.holes.push(new T.Path(pts([[a, b], [a, f], [e, f], [e, b]]))); for (const h of rounds) { const p = h.getPoint(0), o = m.loops().findIndex(l => S.poly(l.out)(p.x, -p.y) < 0); (s[o] || s[0]).holes.push(h); }
        flat(s, 7, -.02, [floor, wall]);
        flat(solid(D.rim), 8.1, 1.1, wall, .16);
        const cover = add(new T.PlaneGeometry(80, 47), new T.MeshBasicMaterial({ map: D.shade, transparent: true, depthWrite: false }), 0, .004, 0); cover.rotation.x = -PI / 2; cover.castShadow = cover.receiveShadow = false; cover.renderOrder = -2;
        const foam = add(new T.ShapeGeometry(solid(D.foam)), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false }), 0, -5.12, 0); foam.rotation.x = -PI / 2; foam.castShadow = foam.receiveShadow = false; v.foam = foam;
      }
      const bar = (q, r, h, mat, par) => { const L = Math.hypot(q[2] - q[0], q[3] - q[1]), s = new T.Shape(); s.absarc(L / 2, 0, r, -PI / 2, PI / 2); s.absarc(-L / 2, 0, r, PI / 2, PI * 1.5); const o = add(new T.ExtrudeGeometry(s, { depth: h - .14, bevelEnabled: true, bevelThickness: .14, bevelSize: .14, bevelOffset: -.14, bevelSegments: 2, curveSegments: 8 }), mat, (q[0] + q[2]) / 2, 0, (q[1] + q[3]) / 2, par); o.rotation.set(-PI / 2, 0, -Math.atan2(q[3] - q[1], q[2] - q[0])); return o; };
      for (const q of m.walls || []) bar(q, .5, 1.1, wall);
      const soft = TT.mat(P.mustard, { roughness: .4 }), dark = TT.mat(0x26454a, { roughness: .5 }), chrome = TT.mat(0xc9d6d8, { roughness: .2, metalness: .6 });
      v.pops = []; for (const q of m.rubber || []) bar(q, .5, .95, soft);
      for (const [x, z, r] of m.bumps || []) { const g = new T.Group(); g.position.set(x, 0, z); G.add(g); add(lathe([[r * .98, 0], [r, .12], [r, .6], [r * .95, .78], [r * .8, .86], [r * .66, .88]]), soft, 0, 0, 0, g); add(lathe([[r * .68, .8], [r * .68, 1.14], [r * .6, 1.24], [0, 1.28]]), wall, 0, 0, 0, g); g.userData.bump = { x1: x, z1: z, r }; v.pops.push(g); }
      // ice and mud lie on the floor in one piece, however many rounds they are made of
      for (const [l, col, tex, o] of [[m.ice, 0xb4d6e0, 'ice', { roughness: .4 }], [m.mud, 0x6b4a30, 'sand', { roughness: .35 }]]) if (l && !open && !(tex === 'ice' && w.mode.id === 'hockey')) { const s = solid(S.loops(region(l))), im = TT.surface(tex); lay(s, TT.mat(new T.Color(col).multiplyScalar(.82).getHex(), {}), .006).scale.set(1, 1, 1); lay(s, TT.mat(col, Object.assign({ map: im, bumpMap: im, bumpScale: tex === 'ice' ? .008 : .09 }, o)), .012); }
      // turning floors
      v.discs = (m.discs || []).map(([x, z, r]) => { const gap = (m.holes || []).find(h => Math.hypot(h[0] - x, h[1] - z) < .1); const g = new T.Group(), im = TT.surface('metal'); g.position.set(x, .014, z); G.add(g); const top = add(gap ? new T.RingGeometry(gap[2] + .5, r - .12, 64) : new T.CircleGeometry(r - .12, 64), TT.mat(new T.Color(m.floor).lerp(new T.Color(m.wall), .35).getHex(), { map: im, bumpMap: im, bumpScale: .05, roughness: .4 }), 0, 0, 0, g); top.rotation.x = -PI / 2; top.castShadow = false; const lines = new T.MeshBasicMaterial({ color: TT.col(m.wall), transparent: true, opacity: .75, depthWrite: false }); for (let k = 0; k < 6; k++) { const s = new T.Shape(), a = k * PI / 3; s.absarc(0, 0, r * .86, a, a + .5); s.absarc(0, 0, r * .74, a + .5, a, true); const q = add(new T.ShapeGeometry(s, 12), lines, 0, .006, 0, g); q.rotation.x = -PI / 2; q.castShadow = false; } const e = add(new T.RingGeometry(r - .2, r + .1, 72), lines, x, .02, z); e.rotation.x = -PI / 2; e.castShadow = false; return g; });
      // bars that swing round, and walls that slide
      v.arms = (m.spins || []).map(([x, z, R, turn, n]) => { const g = new T.Group(); g.position.set(x, 0, z); G.add(g); n = n || 2; for (let k = 0; k < n; k++) { const a = k * 2 * PI / n; bar([Math.cos(a) * .4, Math.sin(a) * .4, Math.cos(a) * R, Math.sin(a) * R], .55, .95, TT.mat(0xffffff, { map: stripes(), roughness: .45 }), g); } add(lathe([[1.15, 0], [1.15, 1.05], [.95, 1.3], [0, 1.36]]), wall, 0, 0, 0, g); add(lathe([[.42, 1.3], [.42, 1.5], [.3, 1.6], [0, 1.62]], 20), chrome, 0, 0, 0, g); return g; });
      v.slid = w.a.move.filter(s => s.kind === 'slide').map(s => { const q = m.slides[s.i], g = new T.Group(); G.add(g); bar(q.slice(0, 4), .55, 1, TT.mat(0xffffff, { map: stripes(), roughness: .45 }), g); const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, t = add(new T.PlaneGeometry(Math.abs(q[4]) * 2 + (q[4] ? 1 : .34), Math.abs(q[5]) * 2 + (q[5] ? 1 : .34)), new T.MeshBasicMaterial({ color: TT.col(m.wall), transparent: true, opacity: .55, depthWrite: false }), x, .01, z); t.rotation.x = -PI / 2; t.castShadow = false; return { s, g, x: q[0], z: q[1] }; });
      // springs: a pad on a coil. tunnels: a dark mouth with a coloured lip, the same colour at both ends
      v.pads = (m.springs || []).map(([x, z, r]) => { const g = new T.Group(); g.position.set(x, 0, z); G.add(g); const e = add(new T.TorusGeometry(r, .14, 8, 40), dark, x, .06, z); e.rotation.x = PI / 2; add(new T.CylinderGeometry(r - .1, r - .1, .1, 40), TT.mat(P.coral, { roughness: .4 }), 0, .03, 0, g).castShadow = false; for (const [a, b] of [[.68, .5], [.36, .18]]) { const q = add(new T.RingGeometry(r * b, r * a, 40), TT.mat(P.rail), 0, .085, 0, g); q.rotation.x = -PI / 2; q.castShadow = false; } return { g, x, z, t: 9 }; });
      v.mouths = (m.tunnels || []).flatMap((q, i) => [[q[0], q[1]], [q[2], q[3]]].map(([x, z]) => { const col = HOLE[i % 4], g = new T.Group(); g.position.set(x, 0, z); G.add(g); const e = add(new T.TorusGeometry(1.75, .24, 10, 40), TT.mat(col, { roughness: .35 }), 0, .06, 0, g); e.rotation.x = PI / 2; const b = add(new T.CircleGeometry(1.7, 40), new T.MeshBasicMaterial({ color: TT.col(0x0c1c1e) }), 0, .02, 0, g); b.rotation.x = -PI / 2; b.castShadow = false; const sw = new T.Group(); sw.position.y = .03; g.add(sw); for (let k = 0; k < 4; k++) { const s = new T.Shape(); for (let n = 0; n <= 10; n++) { const a = k * PI / 2 + n * .16, r = 1.6 - n * .14; s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (let n = 10; n >= 0; n--) { const a = k * PI / 2 + n * .16 + .3 * (1 - n / 10), r = 1.6 - n * .14; s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } const o = add(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: TT.col(col), side: T.DoubleSide }), 0, 0, 0, sw); o.rotation.x = -PI / 2; o.castShadow = false; } return { g, sw, x, z, t: 9 }; }));
      // goals, and the spot a puck is dropped on
      const R = w.arena.rink, nets = w.walls.filter(s => s.kind === 'net');
      if (nets.length) {
        for (const e of [-1, 1]) { const s = new T.Shape(), a = e * R.GX, b = e * (R.GX + R.D), k = e * R.NC, o = -e * R.GZ; s.moveTo(a, o - R.GOAL); s.lineTo(b - k, o - R.GOAL); s.quadraticCurveTo(b, o - R.GOAL, b, o - R.GOAL + R.NC); s.lineTo(b, o + R.GOAL - R.NC); s.quadraticCurveTo(b, o + R.GOAL, b - k, o + R.GOAL); s.lineTo(a, o + R.GOAL); s.closePath(); mark(s, TEAM[e < 0 ? 0 : 1], .016, .55); }
        const line = [], tube = (s, y, r, mat) => { const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), o = add(new T.CylinderGeometry(r, r, L + r, 10), mat, (s.x1 + s.x2) / 2, y, (s.z1 + s.z2) / 2); o.rotation.set(PI / 2, 0, Math.atan2(s.x1 - s.x2, s.z2 - s.z1)); return o; }, cols = TEAM.map(q => TT.mat(q, { roughness: .35 }));
        for (const s of nets) { const col = cols[s.x1 < 0 ? 0 : 1], n = Math.max(1, Math.round(Math.hypot(s.x2 - s.x1, s.z2 - s.z1) / .5)); tube(s, .2, .26, col); tube(s, 1.15, .17, col); for (let k = 0; k <= n; k++) { const x = s.x1 + (s.x2 - s.x1) * k / n, z = s.z1 + (s.z2 - s.z1) * k / n; line.push(x, .2, z, x, 1.15, z); } for (const y of [.5, .82]) line.push(s.x1, y, s.z1, s.x2, y, s.z2); }
        for (const e of [-1, 1]) for (const s of [-1, 1]) { add(new T.CylinderGeometry(.32, .36, 1.5, 16), cols[e < 0 ? 0 : 1], e * R.GX, .75, e * R.GZ + s * R.GOAL); add(new T.SphereGeometry(.32, 16, 10), cols[e < 0 ? 0 : 1], e * R.GX, 1.5, e * R.GZ + s * R.GOAL); }
        const net = new T.BufferGeometry(); net.setAttribute('position', new T.Float32BufferAttribute(line, 3)); G.add(new T.LineSegments(net, new T.LineBasicMaterial({ color: TT.col(P.rail) })));
        const [mx, mz] = m.mid || [0, 0]; for (const k of mz ? [1, -1] : [1]) { const o = add(new T.RingGeometry(2, 2.35, 48), new T.MeshBasicMaterial({ color: TT.col(m.wall), transparent: true, opacity: .8, depthWrite: false }), mx * k, .016, mz * k); o.rotation.x = -PI / 2; o.castShadow = false; }
      }
      const arrows = []; for (const [x1, z1, x2, z2, push, down] of m.belts || []) for (let x = x1 + 1; x < x2; x += 2) for (let z = z1 + 1; z < z2; z += 2) { const e = Math.sign(push), s = new T.Shape(); [[-.6, -.7], [-.1, -.7], [.6, 0], [-.1, .7], [-.6, .7], [.1, 0]].forEach(([a, b]) => { const [p, q] = down ? [b, -a * e] : [a * e, b]; s[s.curves.length || s.currentPoint.x || s.currentPoint.y ? 'lineTo' : 'moveTo'](p + x, q - z); }); arrows.push(s); }
      if (arrows.length) v.belt = mark(arrows, m.wall, .015, .85);
      if (v.marks) { v.marks.clear(); v.marks.mesh.visible = !open && w.mode.id !== 'paint'; v.marks.mesh.material.color.set(m.dust ? TT.col(m.dust) : 0x000000); }
    },
    update(v, w, dt) {
      const m = w.arena.plain; v.boards.visible = !!w.mode.openEdge || w.mode.id === 'paint';
      for (const o of v.pops) { const k = o.scale.x + (1 - o.scale.x) * Math.min(1, dt * 9); o.scale.set(k, 1, k); }
      v.discs.forEach((g, i) => (g.rotation.y = -m.discs[i][3] * w.a.turn)); v.arms.forEach((g, i) => (g.rotation.y = -m.spins[i][3] * w.a.turn)); for (const q of v.slid) q.g.position.set(q.s.x1 - q.x, 0, q.s.z1 - q.z);
      for (const p of v.pads) { p.t += dt; p.g.position.y = p.t < .5 ? Math.sin(p.t * 26) * .5 * Math.exp(-p.t * 7) + .12 : 0; } for (const p of v.mouths) { p.t += dt; if (!still.matches) p.sw.rotation.y -= dt * 1.6; const k = 1 + .22 * Math.exp(-p.t * 6); p.g.scale.set(k, 1, k); }
      if (v.foam && v.foam.parent) v.foam.material.opacity = .17 + (still.matches ? 0 : Math.sin(w.t * 1.1) * .05); if (v.marks && v.marks.mesh.visible) v.marks.step(w, dt);
    },
    event(v, w, e) {
      if (e.t === 'spring') { for (const p of v.pads) if (Math.hypot(e.x - p.x, e.z - p.z) < 4) p.t = 0; return; } if (e.t === 'tunnel') { for (const p of v.mouths) if (Math.hypot(e.x - p.x, e.z - p.z) < 3 || Math.hypot(e.x2 - p.x, e.z2 - p.z) < 3) p.t = 0; return; }
      if (e.t !== 'wall' && e.t !== 'puck') return; for (const o of v.pops || []) if (Math.hypot(e.x - o.position.x, e.z - o.position.z) < o.userData.bump.r + 1.6) o.scale.set(1.3, 1, 1.3); // a post swells when something bounces off it
    }
  };
  TT.views.plain = look; for (const a of Object.values(TT.arenas)) if (a.plain) TT.views.arenas[a.id] = look;
})();
