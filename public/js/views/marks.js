// Pieces the newer modes' looks share, added to TT.vkit (views/modes.js):
//   colour(w, t)        the colour a car plays in: its side's in teams, else its seat's
//   floorRing(v, ...)   a flat ring or disc that follows a sloping or tilting floor
//   cards(v, n, kind)   ten notches above every car (health or charge), always facing the camera
//   pointer(v)          an arrow that hangs over one car
//   face(size)          a small canvas picture that always faces the camera (numbers on the bomb)
//   sideTexture(team)   coral wears bars, blue wears dots, so the sides can be told apart without colour
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, K = TT.vkit, PI = Math.PI, TEAM = TT.TEAM, hex = c => '#' + c.toString(16).padStart(6, '0');
  const M = new T.Matrix4(), V = new T.Vector3(), R = new T.Vector3(), S = new T.Vector3(), col = new T.Color();
  K.still = matchMedia('(prefers-reduced-motion: reduce)');
  K.seat = (w, i) => { const s = w.opts.seats[i]; return P.seats[(s && s.slot != null ? s.slot : i) % 8]; };
  K.colour = (w, t) => (w.mode.teams ? TEAM[t.team] : K.seat(w, t.id));
  K.basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: TT.col(c), side: T.DoubleSide }, o));
  K.mesh = (par, geo, mat, x, y, z, shadow) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = shadow !== false; par.add(m); return m; };

  // rings: radii from the inside out; part(k, seg) false leaves a gap (dashes). place(w, x, z) lays it on the floor there; arc(0..1) shows only part of it.
  K.floorRing = (v, r0, r1, mat, o) => {
    o = o || {}; const seg = o.seg || 48, rows = o.rows || 1, pos = new Float32Array((seg + 1) * (rows + 1) * 3), idx = [];
    for (let i = 0; i < seg; i++) { if (o.dash && i % o.dash >= o.dash / 2) continue; for (let j = 0; j < rows; j++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = o.order || 1; v.fx.add(m);
    return { mesh: m, arc: k => g.setDrawRange(0, Math.round(idx.length / rows / 6 * k) * rows * 6),
      place(w, x, z, k, turn) { k = k == null ? 1 : k; let n = 0; for (let j = 0; j <= rows; j++) { const r = (r0 + (r1 - r0) * j / rows) * k; for (let i = 0; i <= seg; i++) { const a = -PI / 2 + i / seg * PI * 2 + (turn || 0), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; pos[n++] = px; pos[n++] = K.floorH(w, px, pz) + (o.y || .05); pos[n++] = pz; } } g.attributes.position.needsUpdate = true; } };
  };

  function plate(w, h, r) { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5); return new T.ShapeGeometry(s, 5); }
  // look: n -> colour of the lit notches
  K.cards = (v, look) => {
    const n = v.w.tubs.length, on = o => new T.MeshBasicMaterial(Object.assign({ depthTest: false, transparent: true }, o));
    const back = K.inst(v, plate(2.72, .52, .14), on({ color: TT.col(P.ink) }), n), cell = K.inst(v, plate(.2, .32, .05), on({ color: 0xffffff }), n * 10); back.renderOrder = 20; cell.renderOrder = 21;
    cell.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 30).fill(1), 3);
    return { update(w, value) {
      let b = 0, c = 0; const q = v.cam.quaternion; R.set(1, 0, 0).applyQuaternion(q); S.set(1, 1, 1);
      for (const t of w.tubs) {
        if (t.state !== 'drive') continue; const k = value(t); if (k < 0) continue; const x = t.x, y = t.y + K.floorH(w, t.x, t.z) + 3.05, z = t.z;
        back.setMatrixAt(b++, M.compose(V.set(x, y, z), q, S));
        for (let i = 0; i < 10; i++) { const d = (i - 4.5) * .25; cell.setMatrixAt(c, M.compose(V.set(x + R.x * d, y + R.y * d, z + R.z * d), q, S)); cell.setColorAt(c++, col.setHex(i < k ? look(k) : 0x3f6067).convertSRGBToLinear()); }
      }
      K.hide(back, b); K.hide(cell, c);
    } };
  };
  K.health = n => (n > 6 ? 0x8fd36a : n > 3 ? 0xf2b632 : 0xff6a45);

  const down = (k, r) => { const s = new T.Shape(); [[-.24, .62], [.24, .62], [.24, .08], [.62, .08], [0, -.62], [-.62, .08], [-.24, .08]].forEach(([x, y], i) => { const X = x * k + Math.sign(x) * r, Y = y * k + Math.sign(y) * r; if (i) s.lineTo(X, Y); else s.moveTo(X, Y); }); return new T.ShapeGeometry(s); };
  K.pointer = (v, h) => {
    const g = new T.Group(), m = K.basic(0xffffff, { depthTest: false, transparent: true }); g.visible = false; v.fx.add(g);
    const back = K.mesh(g, down(1.12, .1), K.basic(P.ink, { depthTest: false, transparent: true }), 0, 0, 0, false), top = K.mesh(g, down(1, 0), m, 0, 0, 0, false); back.renderOrder = 23; top.renderOrder = 24;
    return { g, show(w, t, c) { g.visible = !!t && t.state === 'drive'; if (!g.visible) return; m.color.copy(TT.col(c)); g.quaternion.copy(v.cam.quaternion); g.position.set(t.x, t.y + K.floorH(w, t.x, t.z) + (h || 4.9) + (K.still.matches ? 0 : Math.sin(w.t * 5) * .14), t.z); } };
  };

  K.face = (v, size) => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(size, size, 1); s.renderOrder = 22; s.visible = false; v.fx.add(s); let was = null;
    return { s, text(str, fill) { const k = str + fill; if (k === was) return; was = k; x.clearRect(0, 0, 128, 128); x.font = '92px Striper, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const b = x.measureText(str), y = 64 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2; x.lineJoin = 'round'; x.lineWidth = 18; x.strokeStyle = '#173a40'; x.strokeText(str, 64, y); x.fillStyle = fill || '#f4f1e6'; x.fillText(str, 64, y); tex.needsUpdate = true; } };
  };

  K.sideTexture = team => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = hex(TEAM[team]); x.fillRect(0, 0, 128, 128); x.fillStyle = '#f4f1e6';
    if (team) for (const [a, b] of [[32, 32], [96, 96]]) { x.beginPath(); x.arc(a, b, 19, 0, 7); x.fill(); } else { x.fillRect(0, 18, 128, 28); x.fillRect(0, 82, 128, 28); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  };
  // Smoke: soft-edged balls that swell and thin out. One pool per match.
  K.smoke = (v, n) => {
    const im = K.inst(v, new T.IcosahedronGeometry(.5, 1), TT.mat(0xffffff, { transparent: true, opacity: .72, depthWrite: false, roughness: 1 }), n), list = [];
    im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    return { add(x, y, z, c, size, life, vx, vz) { if (list.length >= n) list.shift(); list.push({ x, y, z, c, size, life, age: 0, vx: vx || 0, vz: vz || 0, r: Math.random() * 6 }); },
      step(dt) { for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; b.age += dt; if (b.age > b.life) { list.splice(i, 1); continue; } b.x += b.vx * dt; b.z += b.vz * dt; b.y += dt * 1.9; b.vx *= Math.exp(-2 * dt); b.vz *= Math.exp(-2 * dt); }
        list.forEach((b, i) => { const k = b.age / b.life; K.put(im, i, b.x, b.y, b.z, b.size * (.5 + k) * Math.min(1, (1 - k) * 3), b.r, b.r, 0); im.setColorAt(i, col.setHex(b.c).convertSRGBToLinear()); }); K.hide(im, list.length); } };
  };
  // A blast: a ball of flame colours that opens and breaks up, a ring along the floor, smoke after.
  K.blasts = v => {
    const bits = K.bits(v, new T.TetrahedronGeometry(.34), TT.mat(0xffffff, { roughness: .6 }), 260), smoke = K.smoke(v, 90), balls = [], ring = new T.TorusGeometry(1, .07, 6, 48), ball = new T.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 4; i++) { const g = new T.Group(), a = K.mesh(g, ball, K.basic(0xf2b632, { transparent: true }), 0, 0, 0, false), b = K.mesh(g, ball, K.basic(0xf4f1e6, { transparent: true }), 0, 0, 0, false), r = K.mesh(g, ring, K.basic(P.rail, { transparent: true }), 0, -.6, 0, false); r.rotation.x = PI / 2; g.visible = false; v.fx.add(g); balls.push({ g, a, b, r, t: 9 }); }
    return { bits, smoke,
      go(w, x, z, size, colours) {
        const y = K.floorH(w, x, z) + .9, q = balls.reduce((a, b) => (b.t > a.t ? b : a)); q.t = 0; q.size = size; q.g.position.set(x, y, z); v.shake = Math.min(1.1, v.shake + .5);
        const n = K.still.matches ? 14 : 46; for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, s = 4 + Math.random() * size * 3; bits.add(x, y, z, Math.cos(a) * s, 4 + Math.random() * 9, Math.sin(a) * s, colours[i % colours.length], .9 + Math.random() * .7, .6 + Math.random()); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; smoke.add(x + Math.cos(a) * .8, y, z + Math.sin(a) * .8, i % 2 ? 0x55686b : 0xc9d3d0, 1.5 + Math.random(), 1.1 + Math.random() * .6, Math.cos(a) * size, Math.sin(a) * size); }
      },
      step(dt) { bits.step(dt, .4); smoke.step(dt); for (const q of balls) { q.t += dt; const k = q.t / .42; q.g.visible = k < 1; if (k >= 1) continue; const e = 1 - (1 - k) * (1 - k); q.a.scale.setScalar(.4 + q.size * .5 * e); q.b.scale.setScalar(.3 + q.size * .34 * e); q.a.material.opacity = 1 - k * k; q.b.material.opacity = 1 - k; q.r.scale.setScalar(1 + q.size * e); q.r.material.opacity = 1 - k; } } };
  };
  // A side is shown under its cars too, and its ring has a shape of its own: coral a plain ring, blue a beaded one.
  K.rings = (v, w) => {
    const plain = new T.TorusGeometry(1.25, .1, 6, 36), bead = new T.TorusGeometry(1.25, .1, 6, 36), p = bead.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = Math.cos(a * 9) > .1 ? 1.12 : .97; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * (k > 1 ? 1.5 : 1)); }
    const rs = w.tubs.map(t => { const r = K.mesh(v.fx, t.team ? bead : plain, TT.mat(TEAM[t.team], { roughness: .6 }), 0, 0, 0, false); r.rotation.x = PI / 2; r.scale.set(1.36 * TT.PHYS.size, 1.02 * TT.PHYS.size, 1); return r; });
    return q => q.tubs.forEach((t, i) => { const r = rs[i]; r.visible = t.state === 'drive'; r.position.set(t.x, t.y + K.floorH(q, t.x, t.z) + .08, t.z); r.rotation.z = t.a; });
  };
})();
