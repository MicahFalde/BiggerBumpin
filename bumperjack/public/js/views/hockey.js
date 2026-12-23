// Looks for Cold Barge and the hockey puck.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1], hex = c => '#' + c.toString(16).padStart(6, '0');
  function rounded(L, W, C) { const s = new T.Shape(); s.moveTo(-L + C, -W); s.lineTo(L - C, -W); s.absarc(L - C, -W + C, C, -Math.PI / 2, 0); s.lineTo(L, W - C); s.absarc(L - C, W - C, C, 0, Math.PI / 2); s.lineTo(-L + C, W); s.absarc(-L + C, W - C, C, Math.PI / 2, Math.PI); s.lineTo(-L, -W + C); s.absarc(-L + C, -W + C, C, Math.PI, Math.PI * 1.5); return s; }
  function paintIce(R) {
    const k = 48, c = document.createElement('canvas'); c.width = 44 * k; c.height = 24 * k; const x = c.getContext('2d'); x.scale(k, k); x.translate(22, 12);
    x.fillStyle = '#a9d3da'; x.fillRect(-22, -12, 44, 24);
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.lineCap = 'round';
    for (let i = 0; i < 420; i++) { x.strokeStyle = r() < .5 ? 'rgba(255,255,255,.55)' : 'rgba(70,140,155,.25)'; x.lineWidth = .02 + r() * .03; const a = r() * 6.3, X = r() * 44 - 22, Z = r() * 24 - 12, q = 1 + r() * 4; x.beginPath(); x.arc(X, Z, q, a, a + .3 + r() * .9); x.stroke(); }
    x.lineWidth = .32; x.strokeStyle = hex(P.sea); x.beginPath(); x.moveTo(0, -12); x.lineTo(0, 12); x.stroke(); x.beginPath(); x.arc(0, 0, 3.4, 0, 7); x.stroke();
    for (const e of [-1, 1]) { const col = hex(TEAM[e < 0 ? 0 : 1]); x.fillStyle = col + '44'; x.strokeStyle = col; x.lineWidth = .22; x.beginPath(); x.arc(e * R.GX, 0, R.GOAL + 1.1, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(e * R.GX, -R.GOAL); x.lineTo(e * R.GX, R.GOAL); x.stroke(); for (const z of [-5.5, 5.5]) { x.beginPath(); x.arc(e * 9.5, z, .45, 0, 7); x.fillStyle = col; x.fill(); } }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 44, 1 / 24); t.offset.set(.5, .5); return t;
  }
  TT.views.arenas.barge = {
    ownWalls: true,
    build(v, w) {
      const R = w.arena.rink, G = v.arena; v.boards.visible = false;
      const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
      const flat = (shape, depth, mat, y) => { const m = add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
      flat(rounded(R.L + .5, R.W + .5, R.C + .5), .4, [new T.MeshStandardMaterial({ map: paintIce(R), roughness: .22 }), TT.mat(0xbfe3e2)], -.4);
      flat(rounded(25.4, 13.4, 3), 4.5, TT.mat(P.coral, { roughness: .6 }), -5.2);                       // hull
      flat(rounded(25.8, 13.8, 3.3), .5, TT.mat(P.deck[1]), -.95);                                 // gunwale
      const kick = TT.mat(P.mustard), white = TT.mat(P.rail), cap = TT.mat(P.sea);
      for (const s of w.walls) if (s.kind === 'board') { const q = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), X = (s.x1 + s.x2) / 2, Z = (s.z1 + s.z2) / 2, a = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); [[.3, .15, kick, .5], [.65, .62, white, .42], [.14, 1.0, cap, .56]].forEach(([h, y, m, d]) => { const b = add(new T.BoxGeometry(q + .22, h, d), m, X, y, Z); b.rotation.y = a; }); }
      for (const e of [-1, 1]) {                                                                     // nets
        const col = TT.mat(TEAM[e < 0 ? 0 : 1]), X = e * R.GX, tube = (x1, y1, z1, x2, y2, z2) => { const A = new T.Vector3(x1, y1, z1), B = new T.Vector3(x2, y2, z2), m = add(new T.CylinderGeometry(.13, .13, A.distanceTo(B), 10), col); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); };
        const g = R.GOAL, B = X + e * R.D; for (const s of [-1, 1]) { tube(X, 0, s * g, X, 1.7, s * g); tube(X, 1.7, s * g, B, .9, s * g); tube(B, 0, s * g, B, .9, s * g); } tube(X, 1.7, -g, X, 1.7, g); tube(B, .9, -g, B, .9, g);
        const pts = [], ln = (...a) => pts.push(...a); for (let i = 0; i <= 12; i++) { const z = -g + i * g / 6; ln(X, 1.7, z, B, .9, z, B, .9, z, B, 0, z); } for (let i = 1; i < 5; i++) { const u = i / 5, x = X + (B - X) * u, y = 1.7 - .8 * u; ln(x, y, -g, x, y, g, B, .9 * u, -g, B, .9 * u, g); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); G.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: TT.col(P.rail) })));
      }
      // Working barge clutter along the far side: ice blocks, crates, a wheelhouse and mooring posts.
      const ice = TT.mat(0xbfe9ea, { roughness: .2 }), wood = TT.mat(P.deck[1]);
      [[-13, 1], [-11.4, 1], [-12.2, 2], [9.4, 1], [11, 1]].forEach(([x, n]) => add(new T.BoxGeometry(1.4, 1.1, 1.1), ice, x, n * 1.1 - .5, -12.6));
      [[-8.6, 0], [7, 0], [13.4, 0]].forEach(([x]) => add(new T.BoxGeometry(1.5, .9, 1.2), wood, x, .1, -12.6));
      add(new T.BoxGeometry(5, 2.6, 2.2), white, 0, .9, -14.6); add(new T.BoxGeometry(5.6, .3, 2.8), cap, 0, 2.35, -14.6); [-1.5, 0, 1.5].forEach(x => add(new T.BoxGeometry(.9, .8, .1), TT.mat(P.ink), x, 1.3, -13.46));
      for (const x of [-24, 24]) for (const z of [-11, 11]) add(new T.CylinderGeometry(.35, .42, 1.3, 12), TT.mat(P.ink), x, .1, z);
    }
  };
  TT.views.modes.hockey = {
    build(v, w) {
      const g = v.puck = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.75, .75, .34, 28), TT.mat(P.ink, { roughness: .4 })), b = new T.Mesh(new T.CylinderGeometry(.48, .48, .36, 28), TT.mat(P.mustard)), c = new T.Mesh(new T.BoxGeometry(.8, .38, .14), TT.mat(P.ink)); a.castShadow = true; g.add(a, b, c); g.position.y = .2; v.fx.add(g);
      v.rings = w.tubs.map(t => { const m = new T.Mesh(new T.RingGeometry(1.12, 1.4, 32), new T.MeshBasicMaterial({ color: TT.col(TEAM[t.team]) })); m.rotation.x = -Math.PI / 2; m.scale.set(1.36, 1.02, 1); v.fx.add(m); return m; });
      v.trail = Array.from({ length: 12 }, (_, i) => { const m = new T.Mesh(new T.CircleGeometry(.6 * (1 - i / 13), 16), new T.MeshBasicMaterial({ color: TT.col(P.seaLight), transparent: true, opacity: .35 * (1 - i / 12), depthWrite: false })); m.rotation.x = -Math.PI / 2; v.fx.add(m); return m; }); v.path = [];
    },
    update(v, w, dt) {
      const p = w.m.puck; v.puck.visible = !!p; if (p) { v.puck.position.x = p.x; v.puck.position.z = p.z; v.puck.rotation.y += p.spin * dt; v.path.unshift([p.x, p.z]); if (v.path.length > 24) v.path.pop(); } else v.path.length = 0;
      const fast = p && Math.hypot(p.vx, p.vz) > 9; v.trail.forEach((m, i) => { const q = v.path[i * 2]; m.visible = !!(fast && q); if (q) m.position.set(q[0], .03 + i * .001, q[1]); });
      w.tubs.forEach((t, i) => { v.rings[i].visible = t.state === 'drive'; v.rings[i].position.set(t.x, .04, t.z); v.rings[i].rotation.z = -t.a; });
    }
  };
})();
