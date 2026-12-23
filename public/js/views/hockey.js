// Looks for Cold Barge and the hockey puck.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1], hex = c => '#' + c.toString(16).padStart(6, '0');
  function rounded(L, W, C) { const s = new T.Shape(); s.moveTo(-L + C, -W); s.lineTo(L - C, -W); s.absarc(L - C, -W + C, C, -Math.PI / 2, 0); s.lineTo(L, W - C); s.absarc(L - C, W - C, C, 0, Math.PI / 2); s.lineTo(-L + C, W); s.absarc(-L + C, W - C, C, Math.PI / 2, Math.PI); s.lineTo(-L, -W + C); s.absarc(-L + C, -W + C, C, Math.PI, Math.PI * 1.5); return s; }
  function paintIce(R, nets) {
    const w = R.L * 2 + 1, h = R.W * 2 + 1, k = 36, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.translate(w / 2, h / 2);
    x.fillStyle = '#a9d3da'; x.fillRect(-w / 2, -h / 2, w, h);
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.lineCap = 'round';
    for (let i = 0; i < 620; i++) { x.strokeStyle = r() < .5 ? 'rgba(255,255,255,.55)' : 'rgba(70,140,155,.25)'; x.lineWidth = .02 + r() * .03; const a = r() * 6.3, X = (r() - .5) * w, Z = (r() - .5) * h, q = 1 + r() * 4; x.beginPath(); x.arc(X, Z, q, a, a + .3 + r() * .9); x.stroke(); }
    x.lineWidth = .34; x.strokeStyle = hex(P.sea); x.beginPath(); x.moveTo(0, -R.W); x.lineTo(0, R.W); x.stroke(); x.beginPath(); x.arc(0, 0, 4.2, 0, 7); x.stroke();
    if (nets) for (const e of [-1, 1]) {
      const col = hex(TEAM[e < 0 ? 0 : 1]), G = R.GOAL, X = e * R.GX, B = e * (R.GX + R.D), n = e * R.NC; x.strokeStyle = col; x.lineWidth = .24;
      x.fillStyle = col + '99'; x.beginPath(); x.moveTo(X, -G); x.lineTo(B - n, -G); x.quadraticCurveTo(B, -G, B, -G + R.NC); x.lineTo(B, G - R.NC); x.quadraticCurveTo(B, G, B - n, G); x.lineTo(X, G); x.fill(); // the goal's own floor
      x.fillStyle = col + '3a'; x.beginPath(); x.ellipse(X, 0, 4.4, G + 1.2, 0, e < 0 ? -Math.PI / 2 : Math.PI / 2, e < 0 ? Math.PI / 2 : Math.PI * 1.5); x.fill(); x.stroke();
      x.lineWidth = .34; x.beginPath(); x.moveTo(X, -G); x.lineTo(X, G); x.stroke(); for (const z of [-8, 8]) { x.beginPath(); x.arc(e * 11, z, .5, 0, 7); x.fillStyle = col; x.fill(); }
    }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / w, 1 / h); t.offset.set(.5, .5); return t;
  }
  TT.views.arenas.barge = {
    ownWalls: true,
    build(v, w) {
      const R = w.arena.rink, G = v.arena, nets = w.walls.some(s => s.kind === 'net'); v.boards.visible = false;
      const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
      const flat = (shape, depth, mat, y) => { const m = add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
      flat(rounded(R.L + .5, R.W + .5, R.C + .5), .4, [TT.mat(0xffffff, { map: paintIce(R, nets), roughness: .22 }), TT.mat(0xbfe3e2)], -.4);
      flat(rounded(R.L + 3.4, R.W + 1.9, 4), 4.5, TT.mat(P.coral, { roughness: .6 }), -5.2);                       // hull
      flat(rounded(R.L + 3.8, R.W + 2.3, 4.3), .5, TT.mat(P.deck[1]), -.95);                                 // gunwale
      const kick = TT.mat(P.mustard), white = TT.mat(P.rail), cap = TT.mat(P.sea);
      for (const s of w.walls) if (s.kind === 'board') { const q = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), X = (s.x1 + s.x2) / 2, Z = (s.z1 + s.z2) / 2, a = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); [[.3, .15, kick, .5], [.65, .62, white, .42], [.14, 1.0, cap, .56]].forEach(([h, y, m, d]) => { const b = add(new T.BoxGeometry(q + .22, h, d), m, X, y, Z); b.rotation.y = a; }); }
      // Goals: open on top so everyone sees inside, a low net all round, a padded post each side of the mouth.
      const pts = [], tube = (x1, y1, z1, x2, y2, z2, rad, m) => { const A = new T.Vector3(x1, y1, z1), B = new T.Vector3(x2, y2, z2), q = add(new T.CylinderGeometry(rad, rad, A.distanceTo(B) + rad * .6, 10), m); q.position.copy(A).add(B).multiplyScalar(.5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); }, H = 1.15;
      for (const s of w.walls) if (s.kind === 'net') {
        const col = TT.mat(TEAM[s.x1 < 0 ? 0 : 1]); tube(s.x1, .16, s.z1, s.x2, .16, s.z2, .22, col); tube(s.x1, H, s.z1, s.x2, H, s.z2, .16, col);
        const q = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), n = Math.max(1, Math.round(q / .55)); for (let k = 0; k <= n; k++) { const x = s.x1 + (s.x2 - s.x1) * k / n, z = s.z1 + (s.z2 - s.z1) * k / n; pts.push(x, .2, z, x, H, z); } for (const y of [.5, .82]) pts.push(s.x1, y, s.z1, s.x2, y, s.z2);
      }
      if (nets) for (const e of [-1, 1]) for (const s of [-1, 1]) { const col = TT.mat(TEAM[e < 0 ? 0 : 1]); add(new T.CylinderGeometry(.34, .38, 1.9, 16), col, e * R.GX, .95, s * R.GOAL); add(new T.CylinderGeometry(.36, .36, .3, 16), white, e * R.GX, 1.35, s * R.GOAL); add(new T.SphereGeometry(.34, 16, 10), col, e * R.GX, 1.9, s * R.GOAL); }
      const net = new T.BufferGeometry(); net.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); G.add(new T.LineSegments(net, new T.LineBasicMaterial({ color: TT.col(P.rail) })));
      // Working barge clutter along the far side: ice blocks, crates, a wheelhouse and mooring posts.
      const ice = TT.mat(0xbfe9ea, { roughness: .2 }), wood = TT.mat(P.deck[1]);
      [[-13, 1], [-11.4, 1], [-12.2, 2], [9.4, 1], [11, 1]].forEach(([x, n]) => add(new T.BoxGeometry(1.4, 1.1, 1.1), ice, x, n * 1.1 - .5, -R.W - 1.6));
      [[-8.6, 0], [7, 0], [13.4, 0]].forEach(([x]) => add(new T.BoxGeometry(1.5, .9, 1.2), wood, x, .1, -R.W - 1.6));
      add(new T.BoxGeometry(5, 2.6, 2.2), white, 0, .9, -R.W - 3.6); add(new T.BoxGeometry(5.6, .3, 2.8), cap, 0, 2.35, -R.W - 3.6); [-1.5, 0, 1.5].forEach(x => add(new T.BoxGeometry(.9, .8, .1), TT.mat(P.ink), x, 1.3, -R.W - 2.46));
      for (const x of [-R.L - 2.4, R.L + 2.4]) for (const z of [-R.W + 1, R.W - 1]) add(new T.CylinderGeometry(.35, .42, 1.3, 12), TT.mat(P.ink), x, .1, z);
    }
  };
  TT.views.modes.hockey = {
    build(v, w) {
      const g = v.puck = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.95, .95, .4, 32), TT.mat(P.ink, { roughness: .4 })), b = new T.Mesh(new T.CylinderGeometry(.62, .62, .42, 32), TT.mat(P.mustard)), c = new T.Mesh(new T.BoxGeometry(1, .44, .17), TT.mat(P.ink)); a.castShadow = true; g.add(a, b, c); g.position.y = .23; v.fx.add(g);
      v.rings = w.tubs.map(t => { const m = new T.Mesh(new T.RingGeometry(1.12, 1.4, 32), new T.MeshBasicMaterial({ color: TT.col(TEAM[t.team]) })); m.rotation.x = -Math.PI / 2; m.scale.set(1.36 * TT.PHYS.size, 1.02 * TT.PHYS.size, 1); v.fx.add(m); return m; });
      v.trail = Array.from({ length: 12 }, (_, i) => { const m = new T.Mesh(new T.CircleGeometry(.76 * (1 - i / 13), 16), new T.MeshBasicMaterial({ color: TT.col(P.seaLight), transparent: true, opacity: .35 * (1 - i / 12), depthWrite: false })); m.rotation.x = -Math.PI / 2; v.fx.add(m); return m; }); v.path = [];
    },
    update(v, w, dt) {
      const p = w.m.puck; v.puck.visible = !!p; if (p) { v.puck.position.x = p.x; v.puck.position.z = p.z; v.puck.rotation.y += p.spin * dt; v.path.unshift([p.x, p.z]); if (v.path.length > 24) v.path.pop(); } else v.path.length = 0;
      const fast = p && Math.hypot(p.vx, p.vz) > 9; v.trail.forEach((m, i) => { const q = v.path[i * 2]; m.visible = !!(fast && q); if (q) m.position.set(q[0], .03 + i * .001, q[1]); });
      w.tubs.forEach((t, i) => { v.rings[i].visible = t.state === 'drive'; v.rings[i].position.set(t.x, .04, t.z); v.rings[i].rotation.z = -t.a; });
    }
  };
})();
