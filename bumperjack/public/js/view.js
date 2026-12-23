// 3D view core: scene, sun, sea, deck hatches, shared camera. Plug-ins:
//   TT.views.arenas[id] = { build(v,w), update(v,w,dt), event(v,w,e) }   add meshes to v.arena
//   TT.views.modes[id]  = same shape                                      add meshes to v.fx
//   TT.makeTub(seat) -> THREE.Group with userData.update(t,w,dt)          (tubs.js replaces the placeholder)
//   TT.views.items = { update(v,w,dt), event(v,w,e) }
(function () {
  const TT = window.TT, T = window.THREE, C = TT.CELL;
  TT.views = { arenas: {}, modes: {}, items: null };
  const PAL = TT.PAL = { sky: 0x8fd3e8, haze: 0xd9f0ee, sea: 0x1f8a93, seaLight: 0x4fb9b4, deck: [0xd9a066, 0xcf9459, 0xe0ab74], under: 0x7a4a2b, rail: 0xf4f1e6, sun: 0xfff0d0, coral: 0xe4572e, mustard: 0xf2b632, ink: 0x173a40,
    seats: [0xe4572e, 0x2a7de1, 0xf2b632, 0x2f9e5b, 0xe86fa4, 0x7b4b2a, 0xf4f1e6, 0x173a40] };
  // Always make colours through TT.col / TT.mat: r128 needs hex values converted to linear light.
  TT.col = c => new T.Color(c).convertSRGBToLinear();
  TT.mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: TT.col(c), roughness: .75, metalness: 0 }, o));
  TT.makeTub = TT.makeTub || function (s) {
    const g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(1, .8, .8, 20), TT.mat(PAL.seats[s.id % 8])); b.position.y = .55; b.castShadow = true;
    const n = new T.Mesh(new T.BoxGeometry(.5, .2, .3), TT.mat(PAL.rail)); n.position.set(.8, .8, 0); g.add(b, n); return g;
  };
  TT.createView = function (canvas) {
    const v = { canvas, shake: 0, focus: new T.Vector3(), dist: 34, tubs: [] };
    const r = v.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    const s = v.scene = new T.Scene(); s.background = TT.col(PAL.sky); s.fog = new T.Fog(0, 70, 190); s.fog.color = TT.col(PAL.haze);
    v.foot = .11; // share of the screen under the player cards: the camera frames play above it
    v.cam = new T.PerspectiveCamera(38, 1, .5, 400);
    s.add(new T.HemisphereLight(0xe8fbff, 0x8a6a4a, .75));
    const sun = v.sun = new T.DirectionalLight(PAL.sun, 1.05); sun.position.set(-22, 38, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 100 }); sun.shadow.bias = -.0006; s.add(sun);
    const sea = v.sea = new T.Mesh(new T.PlaneGeometry(420, 420, 70, 70), TT.mat(PAL.sea, { roughness: .35, flatShading: true })); sea.rotation.x = -Math.PI / 2; sea.position.y = -8; s.add(sea);
    v.arena = new T.Group(); v.fx = new T.Group(); v.actors = new T.Group(); s.add(v.arena, v.fx, v.actors);

    // Dispose everything a match added, then rebuild.
    const clear = g => { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); while (g.children.length) g.remove(g.children[0]); };
    v.load = w => {
      [v.arena, v.fx, v.actors].forEach(clear); v.w = w; v.round = 0;
      v.tubs = w.tubs.map(t => { const m = TT.makeTub(t); v.actors.add(m); return m; });
      deck(w); rails(w);
      const a = TT.views.arenas[w.arena.id], m = TT.views.modes[w.mode.id]; if (a && a.build) a.build(v, w); if (m && m.build) m.build(v, w);
    };
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), E = new T.Euler(), col = new T.Color();
    function deck(w) { // four boards per hatch, instanced
      const n = w.cells.size * 4, g = new T.BoxGeometry(C - .06, .35, C / 4 - .05), im = v.boards = new T.InstancedMesh(g, TT.mat(0xffffff), n);
      im.receiveShadow = true; im.castShadow = true; im.frustumCulled = false; v.cellList = [...w.cells.values()].map(c => ({ key: c.i + ',' + c.k, drop: 0 }));
      v.cellList.forEach((c, i) => { for (let b = 0; b < 4; b++) im.setColorAt(i * 4 + b, col.setHex(PAL.deck[(i * 7 + b * 5) % 3]).convertSRGBToLinear()); });
      v.arena.add(im);
    }
    function rails(w) {
      v.wallMeshes = []; if (TT.views.arenas[w.arena.id] && TT.views.arenas[w.arena.id].ownWalls) return;
      for (const s of w.walls) { const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), m = new T.Mesh(L < .1 ? new T.CylinderGeometry(s.r, s.r, 1.4, 24) : new T.BoxGeometry(L + s.r, .28, s.r * 1.4), TT.mat(L < .1 ? PAL.coral : PAL.rail)); m.castShadow = true; v.arena.add(m); v.wallMeshes.push([s, m, L]); }
    }
    v.update = (w, dt) => {
      for (let i = 0; i < v.cellList.length; i++) {
        const q = v.cellList[i], c = w.cells.get(q.key); if (!c) continue; const h = w.arena.floor && c.state !== 'gone' ? w.arena.floor(w, c.x, c.z, c) : null;
        q.drop = c.state === 'gone' ? q.drop + dt : 0; const j = c.state === 'shake' ? Math.sin(w.t * 60 + i) * .07 : 0, y = (h ? h.h || 0 : 0) - .18 - q.drop * q.drop * 14;
        E.set(q.drop * 1.3, 0, q.drop * .9 + j * .5); Q.setFromEuler(E);
        for (let b = 0; b < 4; b++) { V.set(c.x + j, y - (c.state === 'shake' ? .12 : 0), c.z + (b - 1.5) * C / 4); v.boards.setMatrixAt(i * 4 + b, M.compose(V, Q, ONE)); }
        if (v.paintCell) v.paintCell(c, i, v.boards);
      }
      v.boards.instanceMatrix.needsUpdate = true; if (v.boards.instanceColor) v.boards.instanceColor.needsUpdate = !!v.paintCell;
      for (const [s, m, L] of v.wallMeshes) { m.position.set((s.x1 + s.x2) / 2, .7, (s.z1 + s.z2) / 2); m.rotation.y = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); }
      w.tubs.forEach((t, i) => { const m = v.tubs[i]; m.visible = t.state === 'drive' || t.state === 'fall'; const f = w.floorAt(t.x, t.z); m.position.set(t.x, t.y + (f ? f.h || 0 : 0), t.z); m.rotation.y = -t.a; m.rotation.z = t.state === 'fall' ? t.y * .12 : 0; if (m.userData.update) m.userData.update(t, w, dt); });
      for (const p of [TT.views.arenas[w.arena.id], TT.views.modes[w.mode.id], TT.views.items]) if (p && p.update) p.update(v, w, dt);
      waves(dt); camera(w, dt);
    };
    v.event = (w, e) => { if (e.t === 'hit') v.shake = Math.min(.8, v.shake + e.power * .018); for (const p of [TT.views.arenas[w.arena.id], TT.views.modes[w.mode.id], TT.views.items]) if (p && p.event) p.event(v, w, e); };
    let st = 0; function waves(dt) { st += dt; const p = sea.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * .16 + st * 1.1) * .5 + Math.cos(p.getY(i) * .21 + st * .8) * .45); p.needsUpdate = true; }
    // One camera that frames every tub still in play.
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    function camera(w, dt) {
      const L = w.tubs.filter(t => t.state === 'drive'); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const t of L) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
      if (!L.length) { x0 = z0 = -8; x1 = z1 = 8; }
      const F = w.arena.frame; if (F) { x0 = -F.x; x1 = F.x; z0 = -F.z; z1 = F.z; } // arenas with goals stay fully in shot
      else if (w.m.nets) { for (const q of w.m.nets) { x0 = Math.min(x0, q.x - 1); x1 = Math.max(x1, q.x + 1); z0 = Math.min(z0, q.z - q.w / 2); z1 = Math.max(z1, q.z + q.w / 2); } const b = w.m.ball; if (b) { z0 = Math.min(z0, b.z - 2); z1 = Math.max(z1, b.z + 2); } } // both goals and the ball too
      const want = Math.max(24, Math.min(62, Math.max((x1 - x0 + 9) / v.cam.aspect, (z1 - z0 + 9) * .92) / (2 * Math.tan(v.cam.fov * Math.PI / 360)) + 9)), k = 1 - Math.exp(-dt * 2.2);
      v.focus.x += ((x0 + x1) / 2 - v.focus.x) * k; v.focus.z += ((z0 + z1) / 2 - v.focus.z) * k; v.dist += (want - v.dist) * k;
      v.shake *= Math.exp(-dt * 7); const q = still.matches ? 0 : v.shake;
      v.cam.position.set(v.focus.x + (Math.random() - .5) * q, v.dist * .82, v.focus.z + v.dist * .6 + (Math.random() - .5) * q); v.cam.lookAt(v.focus.x, 0, v.focus.z + 1);
    }
    v.resize = () => { const W = canvas.clientWidth, H = canvas.clientHeight; r.setSize(W, H, false); const F = H * (1 - v.foot); v.cam.aspect = W / Math.max(1, F); v.cam.setViewOffset(W, F, 0, 0, W, H); }; addEventListener('resize', v.resize); v.resize();
    v.render = () => r.render(s, v.cam);
    v.project = (x, y, z) => { V.set(x, y, z).project(v.cam); return { x: (V.x + 1) / 2 * canvas.clientWidth, y: (1 - V.y) / 2 * canvas.clientHeight }; };
    return v;
  };
})();
