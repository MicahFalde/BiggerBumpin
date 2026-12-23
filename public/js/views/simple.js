// One look for every simple map: a slab in one colour with thick plain walls.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1];
  const shapeOf = p => { const s = new T.Shape(); p.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); s.closePath(); return s; }; // shapes are drawn upright, then laid flat: z turns over
  const look = {
    ownWalls: true,
    build(v, w) {
      const m = w.arena.plain, G = v.arena, open = w.mode.openEdge, wall = TT.mat(m.wall, { roughness: .8 }), floor = TT.mat(m.floor, { roughness: .9 });
      const add = (geo, mat, x, y, z) => { const o = new T.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
      const flat = (shape, depth, top, mat) => { const o = add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat, 0, top - depth, 0); o.rotation.x = -Math.PI / 2; return o; };
      const mark = (shape, col, y, a) => { const o = add(new T.ShapeGeometry(shape, 24), new T.MeshBasicMaterial({ color: TT.col(col), transparent: true, opacity: a, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = y; o.castShadow = false; return o; };
      const c = TT.col(m.floor), d = c.clone().multiplyScalar(.93); for (let i = 0; i < v.boards.count; i++) v.boards.setColorAt(i, ((v.cellList[i >> 2].key.split(',').reduce((a, b) => a + +b, 0)) & 1) ? c : d); v.boards.instanceColor.needsUpdate = true;
      if (!open) {
        const s = shapeOf(m.shape); for (const [a, b, e, f] of m.pits || []) s.holes.push(new T.Path([[a, b], [a, f], [e, f], [e, b]].map(([x, z]) => new T.Vector2(x, -z))));
        flat(s, 5, -.02, [floor, wall]);
      }
      const bar = (s, r, h, mat) => { const q = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), o = add(new T.BoxGeometry(q, h, r * 2), mat, (s.x1 + s.x2) / 2, h / 2, (s.z1 + s.z2) / 2); o.rotation.y = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); for (const [x, z] of [[s.x1, s.z1], [s.x2, s.z2]]) add(new T.CylinderGeometry(r, r, h, 18), mat, x, h / 2, z); };
      if (!open) { // the rim: its inner face is where cars stop, and it is thick on the outside
        const p = m.shape, n = p.length, out = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], k = Math.hypot(x, z) || 1; return [z / k, -x / k]; }); // outward, for points listed clockwise on screen
        const grow = r => p.map((q, i) => [q[0] + out[i][0] * r, q[1] + out[i][1] * r]), s = shapeOf(grow(1.1)); s.holes.push(new T.Path(grow(-.3).reverse().map(([x, z]) => new T.Vector2(x, -z)))); flat(s, 6.1, 1.1, wall);
      }
      const nets = w.walls.some(s => s.kind === 'net');
      for (const s of w.walls) {
        if (s.kind === 'wall') bar(s, s.r, 1.1, wall);
        else if (s.kind === 'net') bar(s, .3, .9, TT.mat(TEAM[s.x1 < 0 ? 0 : 1]));
        else if (s.kind === 'bump') { add(new T.CylinderGeometry(s.r, s.r, .9, 32), TT.mat(P.mustard), s.x1, .45, s.z1); add(new T.CylinderGeometry(s.r * .62, s.r * .62, 1.3, 32), wall, s.x1, .65, s.z1).userData.bump = s; }
      }
      const R = w.arena.rink;
      if (nets) for (const e of [-1, 1]) { const s = new T.Shape(), a = e * R.GX, b = e * (R.GX + R.D), k = e * R.NC; s.moveTo(a, -R.GOAL); s.lineTo(b - k, -R.GOAL); s.quadraticCurveTo(b, -R.GOAL, b, -R.GOAL + R.NC); s.lineTo(b, R.GOAL - R.NC); s.quadraticCurveTo(b, R.GOAL, b - k, R.GOAL); s.lineTo(a, R.GOAL); s.closePath(); mark(s, TEAM[e < 0 ? 0 : 1], .012, .55); }
      if (nets) { const o = add(new T.RingGeometry(2, 2.35, 48), new T.MeshBasicMaterial({ color: TT.col(m.wall), depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = .012; o.castShadow = false; } // the face-off spot
      for (const [x1, z1, x2, z2, push, down] of m.belts || []) for (let x = x1 + 1; x < x2; x += 2) for (let z = z1 + 1; z < z2; z += 2) { const e = Math.sign(push), s = new T.Shape(); [[-.6, -.7], [-.1, -.7], [.6, 0], [-.1, .7], [-.6, .7], [.1, 0]].forEach(([a, b], i) => i ? s.lineTo(a * e, b) : s.moveTo(a * e, b)); const o = mark(s, m.wall, .014, .85); o.position.x = x; o.position.z = z; if (down) o.rotation.z = -Math.PI / 2; }
      v.pops = []; G.traverse(o => { if (o.userData.bump) v.pops.push(o); });
    },
    update(v, w, dt) { v.boards.visible = !!w.mode.openEdge || w.mode.id === 'paint'; for (const o of v.pops) { const k = o.scale.x + (1 - o.scale.x) * Math.min(1, dt * 9); o.scale.set(k, 1, k); } },
    event(v, w, e) { if (e.t !== 'wall' && e.t !== 'puck') return; for (const o of v.pops || []) if (Math.hypot(e.x - o.position.x, e.z - o.position.z) < o.userData.bump.r + 1.6) o.scale.set(1.35, 1, 1.35); } // a post swells when something bounces off it
  };
  for (const a of Object.values(TT.arenas)) if (a.plain) TT.views.arenas[a.id] = look;
})();
