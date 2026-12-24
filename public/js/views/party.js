// Looks for No Vacancy and Puffer. Shared pieces are in marks.js.
(function () {
  const TT = window.TT, T = window.THREE, K = TT.vkit, P = TT.PAL, TEAM = TT.TEAM, PI = Math.PI, VM = TT.views.modes;
  const C = { ink: 0x173a40, cream: 0xf4f1e6, sun: 0xf2b632, coral: 0xe4572e, sea: 0x1f8a93, rope: 0xd9bf83, steel: 0xd4dee0 }, at = (w, x, z) => K.floorH(w, x, z), rnd = n => (Math.random() - .5) * n;
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0), AX = new T.Vector3(), col = new T.Color(), lathe = (pts, n) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);

  // ---------- No Vacancy: painted bays that take the colour of whoever is sitting in them ----------
  function bayTexture() {
    const c = document.createElement('canvas'); c.width = 384; c.height = 288; const x = c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.62)'; x.fillRect(0, 0, 384, 288); x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = x.lineJoin = 'round'; x.strokeRect(17, 17, 350, 254);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function letter() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '112px Striper, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#173a40'; const b = x.measureText('P'); x.fillText('P', 64, 64 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function patch(v, mat, hx, hz, y) { // a flat panel laid over the floor, slope and all
    const nx = 8, nz = 6, g = new T.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position, m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; v.fx.add(m);
    return { m, place(w, b, k) { let i = 0; const c = Math.cos(b.a), s = Math.sin(b.a); for (let r = 0; r <= nz; r++) for (let q = 0; q <= nx; q++) { const u = (q / nx - .5) * 2 * hx * k, f = (r / nz - .5) * 2 * hz * k, X = b.x + u * c - f * s, Z = b.z + u * s + f * c; p.setXYZ(i++, X, at(w, X, Z) + y, Z); } p.needsUpdate = true; } };
  }
  VM.bays = {
    build(v, w) {
      v.paintCell = null; const { HX, HZ } = w.mode.bay, tex = bayTexture(), P1 = letter(), flat = o => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, side: T.DoubleSide }, o));
      v.mv = { bays: Array.from({ length: Math.max(1, w.tubs.length - 1) }, () => ({ base: patch(v, flat({ map: tex }), HX + .35, HZ + .35, .06), p: patch(v, flat({ map: P1 }), .8, .8, .08), at: -9 })), smoke: K.smoke(v, 70), t: -9, was: null };
    },
    update(v, w, dt) {
      const s = v.mv, m = w.m; s.smoke.step(dt); if (s.was !== m.bays) { s.was = m.bays; s.t = w.t; } const hurry = m.left != null && m.left < 2.5 && !K.still.matches && Math.sin(w.t * 20) > .2, k = K.still.matches ? 1 : Math.min(1, .55 + (w.t - s.t) * 3);
      s.bays.forEach((q, i) => { const b = m.bays[i], on = !!b; q.base.m.visible = on; q.p.m.visible = on && b.id < 0; if (!on) return; q.base.place(w, b, k); q.p.place(w, { x: b.x, z: b.z, a: 0 }, k); q.base.m.material.color.copy(TT.col(b.id >= 0 ? K.seat(w, b.id) : hurry ? C.cream : C.sun)); });
    },
    event(v, w, e) { if (e.t !== 'towed' || !v.mv) return; v.shake = Math.min(.8, v.shake + .25); const y = at(w, e.x, e.z) + .6, c = K.seat(w, e.id); for (let i = 0; i < (K.still.matches ? 4 : 10); i++) { const a = i / 10 * PI * 2; v.mv.smoke.add(e.x + Math.cos(a), y, e.z + Math.sin(a), i % 3 ? 0xf4f1e6 : c, 1.6, .9, Math.cos(a) * 5, Math.sin(a) * 5); } }
  };

  // ---------- Puffer: the big one is drawn big and grows spines ----------
  VM.puffer = {
    build(v, w) {
      v.paintCell = null; const cone = new T.ConeGeometry(.13, .62, 7); cone.translate(0, .31, 0); const n = 26, dirs = Array.from({ length: n }, (_, i) => { const a = i * 2.39996, up = .02 + .5 * ((i * .618) % 1); return new T.Vector3(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up)); });
      v.mv = { n, dirs, spikes: K.inst(v, cone, TT.mat(0xffffff, { roughness: .45 }), n * 2, true), bars: K.cards(v, K.health), bits: K.bits(v, new T.TetrahedronGeometry(.24), TT.mat(0xffffff), 90), smoke: K.smoke(v, 40), arrow: K.pointer(v, 6.4), ring: K.floorRing(v, 2.5, 2.8, K.basic(C.sun), { seg: 48, y: .06 }), jolt: 0 }; v.mv.spikes.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 6).fill(1), 3);
    },
    update(v, w, dt) {
      const s = v.mv, m = w.m, b = w.tubs[m.big]; let k = 0; s.bits.step(dt, 1); s.smoke.step(dt); s.jolt *= Math.exp(-9 * dt);
      w.tubs.forEach((t, i) => {
        const g = v.tubs[i], z = TT.PHYS.size + t.puff * .62, wob = t === b && !K.still.matches ? Math.sin(w.t * 38) * s.jolt * .1 : 0; g.scale.set(z * (1 + wob), z * (1 - wob), z * (1 + wob)); if (t.puff < .15 || t.state !== 'drive' || k + s.n > s.spikes.cap) return;
        const c = Math.cos(t.a), q = Math.sin(t.a), y = t.y + at(w, t.x, t.z) + .42 * z, long = Math.min(1.25, t.puff * 1.3); for (const d of s.dirs) { const u = d.x * 1.36, f = d.z * .95; AX.set(d.x * c - d.z * q, d.y + .12, d.x * q + d.z * c).normalize(); s.spikes.setMatrixAt(k, M.compose(V.set(t.x + (u * c - f * q) * z, y + d.y * .7 * z, t.z + (u * q + f * c) * z), Q.setFromUnitVectors(UP, AX), S.set(z, long * z, z))); s.spikes.setColorAt(k++, col.setHex(k % 3 ? C.cream : C.sun).convertSRGBToLinear()); }
      }); K.hide(s.spikes, k);
      s.bars.update({ tubs: b && b.state === 'drive' ? [{ state: 'drive', x: b.x, z: b.z, y: b.y + 1.3 }] : [], floorAt: w.floorAt }, () => Math.ceil(m.air)); s.arrow.show(w, b, b ? K.seat(w, b.id) : C.sun); s.ring.mesh.visible = !!b && b.state === 'drive'; if (b) { s.ring.mesh.material.color.copy(TT.col(K.seat(w, b.id))); s.ring.place(w, b.x, b.z, .72 + b.puff * .4); }
    },
    event(v, w, e) {
      const s = v.mv; if (!s) return; const y = at(w, e.x || 0, e.z || 0) + 1.2; if (e.t === 'leak') { s.jolt = Math.min(1.5, s.jolt + e.n * .5); if (!K.still.matches) for (let i = 0; i < 3; i++) s.smoke.add(e.x + rnd(2), y + .6, e.z + rnd(2), C.cream, .8, .5, rnd(8), rnd(8)); }
      if (e.t === 'puff') { v.shake = Math.min(.9, v.shake + .4); if (!K.still.matches) for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; s.bits.add(e.x, y, e.z, Math.cos(a) * 10, 5 + Math.random() * 4, Math.sin(a) * 10, i % 3 ? K.seat(w, e.id) : C.cream, .7, 1.2); } }
    }
  };
})();
