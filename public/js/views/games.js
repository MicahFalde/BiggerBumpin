// Looks for Own the Puck, King of the Hill, Capture the Flag, Short Fuse, Rust and Live Wire. Shared pieces are in marks.js.
(function () {
  const TT = window.TT, T = window.THREE, K = TT.vkit, P = TT.PAL, TEAM = TT.TEAM, PI = Math.PI, VM = TT.views.modes;
  const C = P.gamev = { steel: 0xd4dee0, ink: 0x173a40, cream: 0xf4f1e6, sun: 0xf2b632, coral: 0xe4572e, sea: 0x1f8a93, rust: [0x9c4a1f, 0xc2632a, 0x6e3416, 0xd98a3d] };
  const at = (w, x, z) => K.floorH(w, x, z), rnd = n => (Math.random() - .5) * n;

  // ---------- Own the Puck: the puck, its trail and a hanging arrow all wear the owner's colour ----------
  VM.own = {
    build(v, w) {
      v.paintCell = null; const g = new T.Group(), body = K.mesh(g, new T.CylinderGeometry(1, 1, .46, 36), TT.mat(C.ink, { roughness: .4 })), top = TT.mat(C.cream, { roughness: .45 }); v.fx.add(g);
      const cap = K.mesh(g, new T.CylinderGeometry(.84, .84, .5, 36), top), mark = TT.mat(C.cream), band = K.mesh(g, new T.TorusGeometry(1, .09, 6, 36), top); band.rotation.x = PI / 2;
      const bars = [K.mesh(g, new T.BoxGeometry(1.1, .53, .2), mark, 0, 0, -.24), K.mesh(g, new T.BoxGeometry(1.1, .53, .2), mark, 0, 0, .24)], dots = [-.36, .36].map(x => K.mesh(g, new T.CylinderGeometry(.22, .22, .53, 16), mark, x, 0, 0)), plain = K.mesh(g, new T.CylinderGeometry(.26, .26, .53, 20), mark);
      const trailM = K.basic(C.cream, { transparent: true, opacity: .5, depthWrite: false }), trail = Array.from({ length: 16 }, (_, i) => { const m = K.mesh(v.fx, new T.CircleGeometry(.95 * (1 - i / 18), 20), trailM, 0, 0, 0, false); m.rotation.x = -PI / 2; return m; });
      v.mv = { g, body, top, bars, dots, plain, trail, trailM, path: [], halo: K.floorRing(v, 1.3, 1.62, K.basic(C.cream), { seg: 32, y: .06 }), arrow: K.pointer(v), rings: w.mode.teams ? K.rings(v, w) : null, chips: K.bits(v, new T.TetrahedronGeometry(.2), TT.mat(0xffffff), 60), own: null };
    },
    update(v, w, dt) {
      const s = v.mv, p = w.m.puck, o = w.m.own >= 0 ? w.tubs[w.m.own] : null; s.g.visible = s.halo.mesh.visible = !!p; if (s.rings) s.rings(w); s.chips.step(dt, 1);
      const c = o ? K.colour(w, o) : C.cream; s.top.color.copy(TT.col(c)); s.trailM.color.copy(TT.col(c)); s.halo.mesh.material.color.copy(TT.col(c)); const side = o && w.mode.teams ? o.team : -1; s.bars.forEach(m => (m.visible = side === 0)); s.dots.forEach(m => (m.visible = side === 1)); s.plain.visible = side < 0;
      s.arrow.show(w, o, c);
      if (!p) { s.path.length = 0; s.trail.forEach(m => (m.visible = false)); return; }
      const h = at(w, p.x, p.z); s.g.position.set(p.x, h + p.y + .26, p.z); s.g.rotation.y += p.spin * dt; s.halo.place(w, p.x, p.z);
      s.path.unshift([p.x, h, p.z]); if (s.path.length > 32) s.path.pop(); const fast = Math.hypot(p.vx, p.vz) > 6; s.trail.forEach((m, i) => { const q = s.path[i * 2]; m.visible = !!(fast && q); if (q) m.position.set(q[0], q[1] + .04 + i * .001, q[2]); });
    },
    event(v, w, e) { if (e.t !== 'take' || !v.mv || K.still.matches) return; const c = K.colour(w, w.tubs[e.id]); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; v.mv.chips.add(e.x, at(w, e.x, e.z) + .5, e.z, Math.cos(a) * 6, 4, Math.sin(a) * 6, i % 3 ? c : C.cream, .5, 1); } }
  };

  // ---------- King of the Hill ----------
  function crown(v) {
    const g = new T.Group(), gold = TT.mat(C.sun, { roughness: .3, metalness: .35, side: T.DoubleSide }), n = 40, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, up = .42 + .34 * Math.abs(((i / n * 5) % 1) * 2 - 1); pos.push(Math.cos(a) * .56, 0, Math.sin(a) * .56, Math.cos(a) * .68, up, Math.sin(a) * .68); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); s.setIndex(idx); s.computeVertexNormals(); K.mesh(g, s, gold);
    const rim = K.mesh(g, new T.TorusGeometry(.57, .07, 6, 32), TT.mat(C.coral), 0, .05, 0); rim.rotation.x = PI / 2; for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; K.mesh(g, new T.SphereGeometry(.1, 10, 8), TT.mat(C.cream), Math.cos(a) * .69, .82, Math.sin(a) * .69); }
    g.visible = false; v.fx.add(g); return g;
  }
  VM.hill = {
    build(v, w) {
      v.paintCell = null; const R = w.mode.ring, b = { depthWrite: false, transparent: true };
      v.mv = { crown: crown(v), fill: K.floorRing(v, 0, R - .3, K.basic(C.sun, Object.assign({ opacity: .34 }, b)), { rows: 4, y: .05 }), edge: K.floorRing(v, R - .32, R, K.basic(C.ink), { seg: 72, y: .07 }), time: K.floorRing(v, R - .32, R, K.basic(C.sun), { seg: 72, y: .09 }), next: K.floorRing(v, R - .5, R, K.basic(C.ink), { seg: 48, dash: 4, y: .07 }), rings: w.mode.teams ? K.rings(v, w) : null, chips: K.bits(v, new T.TetrahedronGeometry(.18), TT.mat(0xffffff), 60), a: 0 };
    },
    update(v, w, dt) {
      const s = v.mv, m = w.m, king = w.mode.teams ? null : w.tubs[m.king], c = king ? K.colour(w, king) : m.side >= 0 ? TEAM[m.side] : C.sun; if (s.rings) s.rings(w); s.chips.step(dt, 1); s.a += K.still.matches ? 0 : dt;
      s.fill.place(w, m.x, m.z); s.edge.place(w, m.x, m.z); s.time.place(w, m.x, m.z); s.time.arc(Math.max(0, Math.min(1, m.t / 18))); for (const q of [s.fill, s.time]) q.mesh.material.color.copy(TT.col(c));
      s.fill.mesh.material.opacity = (king || m.side >= 0 ? .5 : .3) + (m.t < 3 && !K.still.matches ? Math.sin(w.t * 14) * .12 : 0);
      s.next.mesh.visible = !!m.to; if (m.to) s.next.place(w, m.to.x, m.to.z, 1, s.a);
      s.crown.visible = !!king && king.state === 'drive'; if (king) { s.crown.position.set(king.x, king.y + at(w, king.x, king.z) + 2.75, king.z); s.crown.rotation.y += K.still.matches ? 0 : dt * 1.6; }
    },
    event(v, w, e) { if (!v.mv || K.still.matches || e.t !== 'crown') return; for (let i = 0; i < 9; i++) v.mv.chips.add(w.tubs[e.id].x, at(w, e.x, e.z) + 2.6, w.tubs[e.id].z, rnd(8), 4 + Math.random() * 3, rnd(8), i % 2 ? C.sun : K.seat(w, e.id), .6, 1); }
  };

  // ---------- Capture the Flag ----------
  VM.flag = {
    build(v, w) {
      v.paintCell = null; const pole = new T.CylinderGeometry(.075, .09, 3.6, 10), knob = new T.SphereGeometry(.18, 12, 10);
      v.mv = { rings: K.rings(v, w), confetti: K.bits(v, new T.PlaneGeometry(.24, .15), TT.mat(0xffffff, { side: T.DoubleSide }), 90), flags: w.m.flags.map(f => {
        const col = TT.mat(TEAM[f.team], { roughness: .6 }), base = new T.Group(), g = new T.Group(), cloth = new T.Mesh(new T.PlaneGeometry(1.9, 1.25, 12, 3), TT.mat(0xffffff, { map: K.sideTexture(f.team), side: T.DoubleSide, roughness: .8 })); cloth.castShadow = true; v.fx.add(base, g);
        K.mesh(base, new T.CylinderGeometry(.5, .72, .34, 24), col, 0, .17, 0); K.mesh(base, new T.CylinderGeometry(.24, .3, .5, 16), TT.mat(C.cream), 0, .4, 0);
        K.mesh(g, pole, TT.mat(C.cream), 0, 1.8, 0); K.mesh(g, knob, TT.mat(C.sun, { metalness: .3, roughness: .35 }), 0, 3.66, 0); cloth.position.set(.98, 2.9, 0); g.add(cloth);
        const home = [K.floorRing(v, 0, 2.5, K.basic(TEAM[f.team], { transparent: true, opacity: .3, depthWrite: false }), { rows: 2, y: .05 }), K.floorRing(v, 2.5, 2.8, col.clone(), { y: .07, dash: f.team ? 4 : 0 })];
        return { base, g, cloth, rest: cloth.geometry.attributes.position.array.slice(), home, timer: K.floorRing(v, 1.35, 1.7, K.basic(TEAM[f.team]), { seg: 40, y: .1 }), lean: 0 };
      }) };
    },
    update(v, w, dt) {
      const s = v.mv; s.rings(w); s.confetti.step(dt, 2.2);
      w.m.flags.forEach((f, i) => {
        const q = s.flags[i], by = at(w, f.bx, f.bz), t = f.by >= 0 ? w.tubs[f.by] : null; q.base.position.set(f.bx, by, f.bz); q.home.forEach(r => r.place(w, f.bx, f.bz)); const lay = f.state === 'down' ? 1 : 0; q.lean += (lay - q.lean) * Math.min(1, dt * 9);
        if (t) { const a = t.a, k = -1.0; q.g.position.set(t.x + Math.cos(a) * k, t.y + at(w, t.x, t.z) + .75, t.z + Math.sin(a) * k); } else q.g.position.set(f.x, at(w, f.x, f.z) + (lay ? .1 : .3), f.z);
        q.g.rotation.set(0, t ? -t.a + PI : 0, q.lean * -1.05); // on a car it streams out behind; dropped, it lies over
        const p = q.cloth.geometry.attributes.position, sp = K.still.matches ? 0 : 1, fast = t ? 1 + Math.hypot(t.vx, t.vz) * .04 : 1; for (let n = 0; n < p.count; n++) { const x = q.rest[n * 3] + .95; p.setZ(n, Math.sin(x * 3.2 - w.t * 7 * fast) * .16 * x * sp * (1 - q.lean * .7)); } p.needsUpdate = true; q.cloth.geometry.computeVertexNormals();
        q.timer.mesh.visible = f.state === 'down'; if (lay) { q.timer.place(w, f.x, f.z); q.timer.arc(Math.max(0, f.t / 9)); }
      });
    },
    event(v, w, e) { if (e.t !== 'goal' || !v.mv || K.still.matches) return; for (let i = 0; i < 60; i++) { const a = Math.random() * PI * 2, q = 2 + Math.random() * 6; v.mv.confetti.add(e.x, 1 + Math.random() * 2, e.z, Math.cos(a) * q, 6 + Math.random() * 6, Math.sin(a) * q, i % 3 ? TEAM[e.team] : C.cream, 2.2, 1); } }
  };

  // ---------- Short Fuse ----------
  VM.fuse = {
    build(v) {
      v.paintCell = null; const ink = TT.mat(0x24474d, { roughness: .35, metalness: .2 }), rope = TT.mat(0xead6a0), sun = TT.mat(C.sun, { roughness: .4 });
      const one = () => { const g = new T.Group(), ball = K.mesh(g, new T.SphereGeometry(.82, 24, 18), ink, 0, .82, 0), neck = K.mesh(g, new T.CylinderGeometry(.27, .3, .24, 14), sun, 0, 1.68, 0), pts = Array.from({ length: 9 }, (_, i) => new T.Vector3(i * .1, 1.78 + Math.sin(i * .5) * .3, Math.sin(i * .9) * .08)), curve = new T.CatmullRomCurve3(pts), fuse = K.mesh(g, new T.TubeGeometry(curve, 30, .06, 6), rope), spark = K.mesh(g, new T.OctahedronGeometry(.26), K.basic(0xffd34d), 0, 0, 0, false); g.visible = false; v.fx.add(g);
        return { g, ball, fuse, spark, curve, num: K.face(v, 1.5), fill: K.floorRing(v, 0, 5.8, K.basic(C.coral, { transparent: true, opacity: .3, depthWrite: false }), { rows: 5, y: .06 }), rim: K.floorRing(v, 5.65, 6, K.basic(C.coral), { seg: 72, dash: 6, y: .08 }), spit: 0 }; };
      v.mv = { bombs: [one(), one()], blast: K.blasts(v), arrow: [K.pointer(v, 6.6), K.pointer(v, 6.6)] };
    },
    update(v, w, dt) {
      const s = v.mv; s.blast.step(dt);
      s.bombs.forEach((q, i) => {
        const b = w.m.bombs[i], t = b && w.tubs[b.id]; q.g.visible = q.num.s.visible = !!t; s.arrow[i].show(w, t, C.coral); const danger = !!t && b.t < 2; q.fill.mesh.visible = q.rim.mesh.visible = danger; if (!t) return;
        const y = t.y + at(w, t.x, t.z) + 1.75, late = b.t < 2, k = late && !K.still.matches ? 1 + Math.sin(w.t * 26) * .1 : 1; q.g.position.set(t.x, y, t.z); q.g.rotation.y = -t.a; q.g.scale.setScalar(k * (late ? 1.15 : 1)); q.ball.material.color.copy(TT.col(late && Math.sin(w.t * 26) > 0 ? C.coral : 0x24474d));
        const u = Math.max(.02, b.t / b.of); q.fuse.geometry.setDrawRange(0, Math.floor(30 * u) * 36); q.curve.getPoint(u, q.spark.position); q.spark.rotation.set(w.t * 11, w.t * 17, 0); q.spark.scale.setScalar(K.still.matches ? 1 : .8 + Math.random() * .6);
        q.num.text(String(Math.max(0, Math.ceil(b.t))), late ? '#ffd34d' : '#f4f1e6'); q.num.s.position.set(t.x, y + .85, t.z); q.num.s.position.addScaledVector(v.cam.position.clone().sub(q.num.s.position).normalize(), .95);
        if (danger) { const grow = Math.min(1, (2 - b.t) * 5); q.fill.place(w, t.x, t.z, grow); q.rim.place(w, t.x, t.z, grow, K.still.matches ? 0 : w.t * .8); q.fill.mesh.material.opacity = .22 + (K.still.matches ? .1 : .16 * Math.abs(Math.sin(w.t * 8))); }
        q.spit -= dt; if (q.spit <= 0 && !K.still.matches) { q.spit = .06; const p = q.spark.getWorldPosition(new T.Vector3()); s.blast.bits.add(p.x, p.y, p.z, rnd(5), 2 + Math.random() * 3, rnd(5), Math.random() < .5 ? C.sun : C.cream, .35, .35); }
      });
    },
    event(v, w, e) { if (e.t === 'boom' && v.mv) v.mv.blast.go(w, e.x, e.z, 6, [C.coral, C.sun, K.seat(w, e.id), 0x44575b]); }
  };

  // ---------- Rust ----------
  function rustTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, css = n => '#' + n.toString(16).padStart(6, '0');
    x.fillStyle = css(C.rust[0]); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { x.fillStyle = css(C.rust[1 + (r() * 3 | 0)]); x.globalAlpha = .75; x.beginPath(); const X = r() * 256, Y = r() * 256, q = 3 + r() * 17; for (let k = 0; k <= 9; k++) { const a = k / 9 * PI * 2, d = q * (.6 + r() * .6); x.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); } x.fill(); }
    x.globalAlpha = 1; x.fillStyle = '#2d1a12'; for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(r() * 256, r() * 256, 3 + r() * 8, 3 + r() * 6, r() * 3, 0, 7); x.fill(); } // holes eaten through
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1); return t;
  }
  VM.rust = {
    build(v, w) {
      v.paintCell = null; const map = rustTexture(), rusty = TT.mat(0xffffff, { map, roughness: 1 }), dark = TT.mat(C.rust[2], { roughness: 1 }), scab = new T.DodecahedronGeometry(.2, 0), scabM = TT.mat(C.rust[3], { roughness: 1, flatShading: true });
      const cars = w.tubs.map((t, i) => { // a second, rusty skin over the same shapes, shown instead of the painted one
        const g = v.tubs[i], c = g.userData.car, clean = [], rust = [], skin = (par, all) => { for (const m of par.children.slice()) if (m.isMesh) { const q = new T.Mesh(m.geometry, m.material.map ? rusty : all || dark); q.castShadow = true; q.visible = false; par.add(q); clean.push(m); rust.push(q); } }; skin(c); skin(g.userData.bumper, rusty);
        const lumps = new T.Group(); for (let k = 0; k < 9; k++) { const a = k * 2.4, m = K.mesh(lumps, scab, scabM, Math.cos(a) * 1.12, .35 + (k % 3) * .24, Math.sin(a) * .82); m.scale.setScalar(.7 + (k % 4) * .28); m.rotation.set(k, k * 2, 0); } lumps.visible = false; c.add(lumps); rust.push(lumps);
        return { g, clean, rust, on: null, last: 0, shed: 0 };
      });
      const n = 260, stain = K.inst(v, new T.CircleGeometry(.5, 9).rotateX(-PI / 2), TT.mat(C.rust[0], { transparent: true, opacity: .62, depthWrite: false, roughness: 1 }), n); stain.receiveShadow = true;
      v.mv = { cars, stain, spots: [], flakes: K.bits(v, new T.TetrahedronGeometry(.17), TT.mat(0xffffff, { roughness: 1 }), 160), smoke: K.smoke(v, 40), round: w.round };
    },
    update(v, w, dt) {
      const s = v.mv; if (s.round !== w.round) { s.round = w.round; s.spots.length = 0; }
      w.tubs.forEach((t, i) => {
        const q = s.cars[i], on = !!t.rust; if (q.on !== on) { q.on = on; q.clean.forEach(m => (m.visible = !on)); q.rust.forEach(m => (m.visible = on)); if (q.g.userData.flag) q.g.userData.flag.visible = !on; q.g.userData.bumper.rotation.set(on ? .12 : 0, 0, on ? -.14 : 0); }
        if (!on || t.state !== 'drive') return; const y = at(w, t.x, t.z), hot = w.m.hot[t.id] > 0;
        if (hot && !K.still.matches) q.g.position.x += Math.sin(w.t * 60) * .05; // seized up: shudders where it stands
        q.shed -= dt; if (q.shed <= 0) { q.shed = hot ? .1 : .16; if (!K.still.matches) s.flakes.add(t.x + rnd(1.6), y + .9, t.z + rnd(1.2), rnd(3), 2.5, rnd(3), C.rust[Math.random() * 4 | 0], .7, 1); if (hot) s.smoke.add(t.x + rnd(1), y + 1.3, t.z + rnd(1), 0xe9eeea, .9, .7); if (Math.hypot(t.vx, t.vz) > 2) { s.spots.push({ x: t.x - Math.cos(t.a) * .9 + rnd(.8), z: t.z - Math.sin(t.a) * .9 + rnd(.8), k: .5 + Math.random() * .7, age: 0, r: Math.random() * 6 }); if (s.spots.length > s.stain.cap) s.spots.shift(); } }
      });
      let n = 0; s.spots = s.spots.filter(p => (p.age += dt) < 5); for (const p of s.spots) K.put(s.stain, n++, p.x, at(w, p.x, p.z) + .03 + n * .0001, p.z, p.k * Math.min(1, (5 - p.age) * .8), 0, p.r, 0); K.hide(s.stain, n); s.flakes.step(dt, 1); s.smoke.step(dt);
    },
    event(v, w, e) { if (e.t !== 'rust' || !v.mv) return; const y = at(w, e.x, e.z); for (let i = 0; i < 26; i++) { const a = Math.random() * PI * 2, q = 2 + Math.random() * 5; v.mv.flakes.add(e.x, y + .8, e.z, Math.cos(a) * q, 3 + Math.random() * 4, Math.sin(a) * q, C.rust[i % 4], .9, 1.5); } }
  };

  // ---------- Live Wire ----------
  const boltShape = k => { const s = new T.Shape(); [[.14, 1], [-.55, -.12], [-.06, -.12], [-.2, -1], [.55, .22], [.06, .22], [.42, 1]].forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); return s; };
  VM.wire = {
    build(v, w) {
      v.paintCell = null; const flat = boltShape(1.15), bolt = new T.ShapeGeometry(flat); bolt.rotateX(-PI / 2); const solid = new T.ExtrudeGeometry(boltShape(.52), { depth: .16, bevelEnabled: false }); solid.translate(0, 0, -.08);
      const R = w.mode.pad, S = w.mode.spot, bulb = new T.SphereGeometry(.2, 12, 10), lamps = 14;
      v.mv = {
        pads: w.m.pads.map(() => ({ disc: K.floorRing(v, 0, R, TT.mat(C.sea, { roughness: .4 }), { rows: 2, y: .05 }), rim: K.floorRing(v, R - .22, R + .12, TT.mat(C.steel, { roughness: .3, metalness: .4 }), { y: .08 }), bolt: K.mesh(v.fx, bolt, K.basic(C.sun), 0, 0, 0, false) })),
        disc: K.floorRing(v, 0, S, K.basic(0xffe58a), { rows: 3, y: .06 }), edge: K.floorRing(v, S, S + .36, K.basic(C.ink), { seg: 56, y: .08 }), next: K.floorRing(v, S - .2, S + .3, K.basic(C.ink), { dash: 4, y: .08 }), time: K.floorRing(v, 1.05, 1.4, K.basic(C.coral), { seg: 56, y: .1 }),
        on: K.inst(v, bulb, TT.mat(0xfff3b8, { roughness: .2, emissive: TT.col(0xf2b632), emissiveIntensity: .7 }), lamps), off: K.inst(v, bulb, TT.mat(0xb98a2a, { roughness: .4 }), lamps), lamps,
        loose: K.inst(v, solid, TT.mat(0xffd34d, { roughness: .3, emissive: TT.col(0xf2b632), emissiveIntensity: .35 }), 90, true), bars: K.cards(v, n => (n > 8 ? 0xfff3b8 : n > 4 ? 0xffd34d : 0xe0a02a)), bits: K.bits(v, new T.TetrahedronGeometry(.2), TT.mat(0xffffff), 90), coins: K.inst(v, solid, K.basic(0xffd34d), 40), up: [], rings: w.mode.teams ? K.rings(v, w) : null
      };
    },
    update(v, w, dt) {
      const s = v.mv, m = w.m; if (s.rings) s.rings(w); s.bits.step(dt, 1); s.bars.update(w, t => t.charge);
      m.pads.forEach((p, i) => { const q = s.pads[i], y = at(w, p.x, p.z), used = w.tubs.some(t => t.lit === 1 && Math.hypot(t.x - p.x, t.z - p.z) < w.mode.pad); q.disc.place(w, p.x, p.z); q.rim.place(w, p.x, p.z); q.bolt.position.set(p.x, y + .12, p.z); q.bolt.scale.setScalar(used && !K.still.matches ? 1 + Math.sin(w.t * 18) * .08 : 1); });
      const S = w.mode.spot, c = m.spot; s.disc.place(w, c.x, c.z); s.edge.place(w, c.x, c.z); s.time.place(w, c.x, c.z); s.time.arc(Math.max(0, m.t / 16)); let a = 0, b = 0;
      for (let i = 0; i < s.lamps; i++) { const q = i / s.lamps * PI * 2, x = c.x + Math.cos(q) * (S + .18), z = c.z + Math.sin(q) * (S + .18), lit = K.still.matches || (i + Math.floor(w.t * 5)) % 2; if (lit) K.put(s.on, a++, x, at(w, x, z) + .2, z, 1); else K.put(s.off, b++, x, at(w, x, z) + .2, z, 1); } K.hide(s.on, a); K.hide(s.off, b);
      s.next.mesh.visible = !!m.to; if (m.to) s.next.place(w, m.to.x, m.to.z, 1, K.still.matches ? 0 : w.t);
      let n = 0; for (const p of w.props) if (p.kind === 'spark' && n < s.loose.cap && (p.age < 7 || K.still.matches || Math.sin(p.age * 22) > -.2)) K.put(s.loose, n++, p.x, at(w, p.x, p.z) + p.y + .62, p.z, 1.15, 0, K.still.matches ? 0 : w.t * 3 + p.id, .15); K.hide(s.loose, n);
      n = 0; s.up = s.up.filter(q => (q.t += dt) < .7); for (const q of s.up) if (n < s.coins.cap) K.put(s.coins, n++, q.x, q.y + q.t * 4.5, q.z, 1.1 * (1 - q.t), 0, q.t * 9, 0); K.hide(s.coins, n); // banked notches fly up off the car
    },
    event(v, w, e) {
      const s = v.mv; if (!s) return; if (e.t === 'bank') for (let i = 0; i < e.n; i++) s.up.push({ x: e.x + rnd(1.2), y: at(w, e.x, e.z) + 1.6 + i * .3, z: e.z + rnd(.6), t: 0 });
      if (K.still.matches) return; if (e.t === 'spark') for (let i = 0; i < 4; i++) s.bits.add(e.x, at(w, e.x, e.z) + .8, e.z, rnd(6), 3, rnd(6), i % 2 ? C.sun : C.cream, .35, .7); if (e.t === 'spill') for (let i = 0; i < 8; i++) s.bits.add(e.x, at(w, e.x, e.z) + 1.2, e.z, rnd(12), 5, rnd(12), i % 2 ? C.sun : C.cream, .45, 1);
    }
  };
})();
