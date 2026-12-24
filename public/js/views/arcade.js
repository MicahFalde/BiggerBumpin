// Looks for Ducklings, Cold Snap, Plughole, Putters, Cannonball and Anvils. Shared pieces are in marks.js.
(function () {
  const TT = window.TT, T = window.THREE, K = TT.vkit, P = TT.PAL, PI = Math.PI, VM = TT.views.modes;
  const C = { ink: 0x173a40, cream: 0xf4f1e6, sun: 0xf2b632, coral: 0xe4572e, down: 0xf6cf3f, bill: 0xef8a2c, ice: 0xbfe6f2, iron: 0x39454a, dark: 0x0c2429, foam: 0xe9f7f5 }, at = (w, x, z) => K.floorH(w, x, z), rnd = n => (Math.random() - .5) * n;
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), col = new T.Color();
  const pose = (x, y, z, rx, ry, rz, sx, sy, sz) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), S.set(sx, sy == null ? sx : sy, sz == null ? sx : sz));
  const tint = (im, n) => { im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); return im; };
  const basic = (c, o) => K.basic(c, Object.assign({ transparent: true, depthWrite: false }, o)), chips = (v, n) => K.bits(v, new T.TetrahedronGeometry(.2), TT.mat(0xffffff), n || 80);
  const disc = (v, r, m, y) => K.floorRing(v, 0, r, m, { rows: 2, y: y || .05 });
  function canvas(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function burst(b, w, x, y, z, n, colours, sp, up) { if (K.still.matches) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + rnd(.5), q = sp * (.6 + Math.random() * .6); b.add(x, y, z, Math.cos(a) * q, up * (.6 + Math.random() * .7), Math.sin(a) * q, colours[i % colours.length], .7 + Math.random() * .4, .8 + Math.random() * .5); } }

  // ---------- Ducklings ----------
  VM.ducks = {
    build(v, w) {
      v.paintCell = null; const n = 60, egg = new T.SphereGeometry(.42, 16, 12), p = egg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x * 1.22, p.getY(i) * .92 + (x < -.15 ? (-x - .15) * .55 : 0), p.getZ(i)); } egg.computeVertexNormals(); // a tail that turns up
      const down = TT.mat(C.down, { roughness: .85 }), bill = new T.ConeGeometry(.13, .3, 10); bill.rotateZ(-PI / 2); bill.scale(1, .55, 1.25);
      v.mv = { rings: w.mode.teams ? K.rings(v, w) : null, n, body: K.inst(v, egg, down, n, true), head: K.inst(v, new T.SphereGeometry(.29, 14, 10), down, n, true), bill: K.inst(v, bill, TT.mat(C.bill, { roughness: .5 }), n), eye: K.inst(v, new T.SphereGeometry(.055, 8, 6), TT.mat(C.ink, { roughness: .2 }), n * 2), scarf: tint(K.inst(v, new T.TorusGeometry(.2, .075, 8, 16).rotateX(PI / 2), TT.mat(0xffffff, { roughness: .7 }), n), n), bits: chips(v, 70), hop: {} };
    },
    update(v, w, dt) {
      const s = v.mv, tr = w.mode.trail; let k = 0, q = 0; if (s.rings) s.rings(w); s.bits.step(dt, 1.5);
      const put = (x, y, z, a, step, c) => {
        if (k >= s.n) return; const still = K.still.matches, roll = still ? 0 : Math.sin(step) * .16, y0 = y + (still ? 0 : Math.abs(Math.sin(step)) * .1), ca = Math.cos(a), sa = Math.sin(a);
        s.body.setMatrixAt(k, pose(x, y0 + .42, z, roll, -a, 0, 1.12)); const hx = x + ca * .36, hz = z + sa * .36; s.head.setMatrixAt(k, pose(hx, y0 + .98, hz, 0, -a, 0, 1.08)); s.bill.setMatrixAt(k, pose(hx + ca * .36, y0 + .94, hz + sa * .36, 0, -a, 0, 1.1));
        for (const e of [-1, 1]) s.eye.setMatrixAt(q++, pose(hx + ca * .2 - sa * .2 * e, y0 + 1.06, hz + sa * .2 + ca * .2 * e, 0, 0, 0, 1)); s.scarf.setMatrixAt(k, pose(hx - ca * .06, y0 + .74, hz - sa * .06, 0, -a, 0, c == null ? .001 : 1.15)); s.scarf.setColorAt(k, col.setHex(c == null ? C.cream : c).convertSRGBToLinear()); k++;
      };
      for (const t of w.tubs) { if (t.state !== 'drive') continue; let px = t.x, pz = t.z; for (let i = 0; i < t.score; i++) { const [x, z] = tr(w, t, i); put(x, at(w, x, z), z, Math.atan2(pz - z, px - x), w.t * 13 + i * 1.7, K.colour(w, t)); px = x; pz = z; } }
      for (const p of w.props) if (p.kind === 'duck') put(p.x, at(w, p.x, p.z) + p.y, p.z, p.a, w.t * 9 + p.id, null);
      for (const m of [s.body, s.head, s.bill, s.scarf]) K.hide(m, k); K.hide(s.eye, q);
    },
    event(v, w, e) { const s = v.mv; if (!s) return; const y = at(w, e.x || 0, e.z || 0) + .9; if (e.t === 'duck') burst(s.bits, w, e.x, y, e.z, 5, [C.down, C.cream], 3, 4); else if (e.t === 'cut' || e.t === 'scatter') { burst(s.bits, w, e.x, y, e.z, 8 + e.n * 2, [C.down, C.cream, C.down], 6, 6); if (e.n > 3) v.shake = Math.min(.7, v.shake + .2); } }
  };

  // ---------- Cold Snap: a frozen car sits in a block of ice ----------
  function block() { // a lump of ice: a box with its faces broken up
    const g = new T.BoxGeometry(3.5, 2.5, 2.5, 4, 3, 3).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 2.3 + z * 1.7) * .13 + Math.cos(y * 3.1 + x) * .11, k = 1 - .1 * Math.max(0, Math.hypot(x / 1.75, y / 1.25, z / 1.25) - 1); p.setXYZ(i, (x + n) * k, (y + n * .7) * k, (z - n) * k); } g.translate(0, 1.15, 0); g.computeVertexNormals(); return g;
  }
  VM.frost = {
    build(v, w) {
      v.paintCell = null; const g = block(), m = TT.mat(C.ice, { roughness: .08, metalness: .2, transparent: true, opacity: .5, depthWrite: false, flatShading: true }); v.mv = { rings: K.rings(v, w), blocks: w.tubs.map(() => { const b = K.mesh(v.fx, g, m, 0, 0, 0); b.visible = false; b.renderOrder = 3; return b; }), bits: chips(v, 160), cold: w.tubs.map(() => 0), left: w.tubs.map(() => K.floorRing(v, 2.35, 2.62, basic(C.cream), { seg: 48, y: .07 })) };
    },
    update(v, w, dt) {
      const s = v.mv; s.rings(w); s.bits.step(dt, 1); w.tubs.forEach((t, i) => {
        const on = t.ice > 0 && t.state === 'drive', b = s.blocks[i], r = s.left[i]; s.cold[i] = on ? Math.min(1, s.cold[i] + dt * 7) : 0; b.visible = r.mesh.visible = on; if (!on) return; const k = K.still.matches ? 1 : .7 + .3 * s.cold[i], y = t.y + at(w, t.x, t.z), late = t.ice < 1.5 && !K.still.matches ? Math.sin(w.t * 45) * .05 : 0;
        b.position.set(t.x + late, y, t.z); b.rotation.y = -t.a; b.scale.setScalar(k * TT.PHYS.size / 1.2); r.place(w, t.x, t.z); r.arc(t.ice / w.mode.full);
      });
    },
    event(v, w, e) { const s = v.mv; if (!s) return; if (e.t === 'freeze' || e.t === 'thaw') { burst(s.bits, w, e.x, at(w, e.x, e.z) + 1.2, e.z, e.t === 'thaw' ? 24 : 12, [C.ice, C.cream], e.t === 'thaw' ? 8 : 5, 7); v.shake = Math.min(.8, v.shake + (e.t === 'freeze' ? .22 : .08)); } if (e.t === 'snap') v.shake = Math.min(1, v.shake + .5); }
  };

  // ---------- Plughole: water running round and down a brass-rimmed drain ----------
  const swirl = () => canvas(512, (x, n) => { // arms of foam that start wide at the rim and run thin into the drain
    x.translate(n / 2, n / 2); for (let a = 0; a < 7; a++) { x.rotate(PI * 2 / 7); const long = a % 2 ? .72 : 1, L = [], R = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * long, r = 38 + u * 206, q = -1.15 * Math.log(1 + u * 5), wide = (a % 2 ? 5 : 11) * Math.sin(Math.PI * Math.min(1, .12 + i / 40 * .88)) / r * 1.6; L.push([Math.cos(q - wide) * r, Math.sin(q - wide) * r]); R.unshift([Math.cos(q + wide) * r, Math.sin(q + wide) * r]); } x.fillStyle = a % 2 ? 'rgba(190,232,232,.8)' : 'rgba(244,250,248,.95)'; x.beginPath(); L.concat(R).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.fill(); }
  });
  VM.plug = {
    build(v, w) {
      v.paintCell = null; const g = new T.Group(), flat = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), wet = new T.Mesh(new T.CircleGeometry(1, 64).rotateX(-PI / 2), basic(0x1f7d8c, { opacity: .62 })), sw = new T.Mesh(flat, basic(0xffffff, { map: swirl() })), sw2 = new T.Mesh(flat, basic(0xffffff, { map: sw.material.map, opacity: .6 })), hole = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-PI / 2), basic(C.dark)), rim = new T.Mesh(new T.TorusGeometry(1, .11, 10, 48).rotateX(PI / 2), TT.mat(0xc9a14a, { metalness: .6, roughness: .25 }));
      [wet, sw, sw2, hole, rim].forEach((m, i) => { m.position.y = .035 + i * .008; m.renderOrder = 1 + i; m.frustumCulled = false; g.add(m); }); rim.castShadow = true; g.visible = false; v.fx.add(g);
      v.mv = { g, wet, sw, sw2, hole, rim, bits: chips(v, 90), next: K.floorRing(v, 2.1, 2.45, basic(C.sun), { dash: 8, seg: 48, y: .06 }) };
    },
    update(v, w, dt) {
      const s = v.mv, h = w.m.hole, m = w.mode.mouth; s.bits.step(dt, .6); s.g.visible = !!h && h.k > .02;
      if (s.g.visible) { const k = h.k, mv = K.still.matches ? 0 : 1; s.g.position.set(h.x, at(w, h.x, h.z), h.z); s.wet.scale.setScalar(h.r * k); s.sw.scale.setScalar(h.r * .98 * k); s.sw2.scale.setScalar(h.r * .62 * k); s.sw.rotation.y -= dt * 1.5 * mv; s.sw2.rotation.y -= dt * 3.4 * mv; s.hole.scale.setScalar(m * k); s.rim.scale.setScalar(Math.max(.01, m * k)); }
      const n = w.m.to; s.next.mesh.visible = !!n; if (n) s.next.place(w, n.x, n.z, 1, K.still.matches ? 0 : w.t * 2);
    },
    event(v, w, e) { if (e.t !== 'gulp' || !v.mv) return; v.shake = Math.min(.9, v.shake + .4); burst(v.mv.bits, w, e.x, .5, e.z, 26, [C.foam, C.foam, 0x2a8f99, K.seat(w, e.id)], 5, 13); }
  };

  // ---------- Putters ----------
  VM.putt = {
    build(v, w) {
      v.paintCell = null; const R = w.mode.ball, band = new T.TorusGeometry(R * .93, R * .16, 8, 32), g = new T.Group(), pole = K.mesh(g, new T.CylinderGeometry(.07, .07, 5.4, 10), TT.mat(C.cream, { roughness: .4 }), 0, 2.7, 0), sh = new T.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(1.1, .25, 2, -.62); sh.quadraticCurveTo(1, -.9, 0, -1.3); const flag = K.mesh(g, new T.ShapeGeometry(sh, 8), TT.mat(C.coral, { side: T.DoubleSide, roughness: .7 }), .06, 5.3, 0); v.fx.add(g);
      v.mv = { rings: w.mode.teams ? K.rings(v, w) : null, g, flag, pole, cup: disc(v, w.mode.cup, basic(C.dark), .045), lip: K.floorRing(v, w.mode.cup, w.mode.cup + .24, basic(C.cream), { y: .055 }), bits: chips(v, 110), balls: w.tubs.map((t, i) => { const b = new T.Group(); K.mesh(b, new T.SphereGeometry(R, 24, 18), TT.mat(K.seat(w, i), { roughness: .22 })); K.mesh(b, band, TT.mat(C.cream, { roughness: .3 })); v.fx.add(b); return b; }), pads: w.tubs.map((t, i) => K.floorRing(v, R + .22, R + .42, basic(K.seat(w, i)), { seg: 28, y: .06 })) };
    },
    update(v, w, dt) {
      const s = v.mv, c = w.m.cup; if (s.rings) s.rings(w); s.bits.step(dt, 1); const near = w.m.balls.some(b => b && Math.hypot(b.x - c.x, b.z - c.z) < 4), up = near ? 1.6 : 0, still = K.still.matches; s.lift = (s.lift || 0) + (up - (s.lift || 0)) * Math.min(1, dt * 6);
      s.g.position.set(c.x, at(w, c.x, c.z) + s.lift, c.z); s.g.scale.setScalar(1.35); s.g.rotation.y = still ? 0 : Math.sin(w.t * 1.6) * .25; s.flag.scale.set(1, 1 + (still ? 0 : Math.sin(w.t * 5) * .06), 1); s.cup.place(w, c.x, c.z); s.lip.place(w, c.x, c.z);
      w.m.balls.forEach((b, i) => { const m = s.balls[i], r = s.pads[i]; m.visible = r.mesh.visible = !!b; if (!b) return; const v0 = Math.hypot(b.vx, b.vz); m.position.set(b.x, at(w, b.x, b.z) + b.y + w.mode.ball, b.z); if (v0 > .2) m.quaternion.premultiply(Q.setFromAxisAngle(V.set(b.vz / v0, 0, -b.vx / v0), v0 * dt / w.mode.ball)); r.place(w, b.x, b.z); });
    },
    event(v, w, e) { if (e.t !== 'holed' || !v.mv) return; v.shake = Math.min(.7, v.shake + .2 * e.n); burst(v.mv.bits, w, e.x, .4, e.z, 18 * e.n, [K.seat(w, e.id), C.cream, C.sun], 5, 12); }
  };

  // ---------- Cannonball: the ball rides on the nose, with a dotted line to where it will go ----------
  VM.cannon = {
    build(v, w) {
      v.paintCell = null; const iron = TT.mat(C.iron, { roughness: .4, metalness: .2 }), n = w.tubs.length; v.mv = { rings: w.mode.teams ? K.rings(v, w) : null, balls: K.inst(v, new T.SphereGeometry(.68, 22, 16), iron, 24, true), rack: tint(K.inst(v, new T.TorusGeometry(.62, .13, 8, 24).rotateX(PI / 2), TT.mat(0xffffff, { roughness: .4 }), n), n), dots: tint(K.inst(v, new T.CircleGeometry(.2, 14).rotateX(-PI / 2), basic(0xffffff, { opacity: .85 }), n * 8), n * 8), halo: K.inst(v, new T.RingGeometry(.95, 1.18, 32).rotateX(-PI / 2), basic(C.sun), 24), smoke: K.smoke(v, 90), bits: chips(v, 90), puff: 0 };
    },
    update(v, w, dt) {
      const s = v.mv; let b = 0, r = 0, d = 0, h = 0; if (s.rings) s.rings(w); s.smoke.step(dt); s.bits.step(dt, 1); s.puff += dt; const puff = s.puff > .035; if (puff) s.puff = 0;
      for (const p of w.props) { if (p.kind !== 'shot' || b > 22) continue; const y = at(w, p.x, p.z) + p.y; s.balls.setMatrixAt(b++, pose(p.x, y + .68, p.z, 0, 0, 0, 1)); if (p.hot) { if (puff) s.smoke.add(p.x, y + .5, p.z, C.cream, .75, .4); } else s.halo.setMatrixAt(h++, pose(p.x, at(w, p.x, p.z) + .05, p.z, 0, 0, 0, K.still.matches ? 1 : 1 + Math.sin(w.t * 5 + p.id) * .09)); }
      for (const t of w.tubs) {
        if (!w.m.load[t.id] || t.state !== 'drive' || b > 22) continue; const c = Math.cos(t.a), q = Math.sin(t.a), y = t.y + at(w, t.x, t.z), x = t.x + c * 1.2, z = t.z + q * 1.2; s.rack.setMatrixAt(r, pose(x, y + 1.02, z, 0, 0, 0, 1)); s.rack.setColorAt(r++, col.setHex(K.colour(w, t)).convertSRGBToLinear()); s.balls.setMatrixAt(b++, pose(x, y + 1.38, z, 0, 0, 0, .9));
        for (let i = 0; i < 8; i++) { const u = 3 + i * 1.5, X = t.x + c * u, Z = t.z + q * u; if (!w.floorAt(X, Z) || TT.kit.wallDist(w, X, Z) < .2) break; s.dots.setMatrixAt(d, pose(X, at(w, X, Z) + .06, Z, 0, 0, 0, 1 - i * .08)); s.dots.setColorAt(d++, col.setHex(K.colour(w, t)).convertSRGBToLinear()); }
      }
      K.hide(s.balls, b); K.hide(s.rack, r); K.hide(s.dots, d); K.hide(s.halo, h);
    },
    event(v, w, e) { const s = v.mv; if (!s) return; if (e.t === 'fire') { v.shake = Math.min(.8, v.shake + .16); for (let i = 0; i < (K.still.matches ? 3 : 8); i++) s.smoke.add(e.x + rnd(.6), .9 + rnd(.4), e.z + rnd(.6), i % 3 ? C.cream : C.sun, 1.1, .5, Math.cos(e.a) * 9 * Math.random() + rnd(4), Math.sin(e.a) * 9 * Math.random() + rnd(4)); } if (e.t === 'shot') { v.shake = Math.min(1, v.shake + .4); burst(s.bits, w, e.x, 1.2, e.z, 22, [K.seat(w, e.by), K.seat(w, e.id), C.cream], 9, 8); } }
  };

  // ---------- Anvils ----------
  function anvilGeo() {
    const s = new T.Shape(); [[-.95, 0], [.95, 0], [.95, .22], [.42, .42], [.36, .95], [.8, 1.12], [1.15, 1.2], [1.15, 1.72], [-.72, 1.72], [-1.75, 1.5], [-.8, 1.2], [-.36, .95], [-.42, .42], [-.95, .22]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new T.ExtrudeGeometry(s, { depth: .95, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2 }); g.translate(0, 0, -.475); return g;
  }
  VM.anvils = {
    build(v) { v.paintCell = null; const n = 26; v.mv = { n, iron: K.inst(v, anvilGeo(), TT.mat(C.iron, { roughness: .45, metalness: .2 }), n, true), shade: Array.from({ length: n }, () => ({ d: disc(v, 1, basic(C.dark, { opacity: .5 }), .05), r: K.floorRing(v, .93, 1, basic(C.coral), { y: .06, seg: 40 }) })), smoke: K.smoke(v, 110), bits: chips(v, 90), flat: [], pan: tint(K.inst(v, new T.CylinderGeometry(1.7, 1.7, .08, 28), TT.mat(0xffffff, { roughness: .5 }), 8), 8) }; },
    update(v, w, dt) {
      const s = v.mv; let n = 0; s.smoke.step(dt); s.bits.step(dt, .8); s.shade.forEach((q, i) => { const a = w.m.list[i], on = !!a && a.t > 0; q.d.mesh.visible = q.r.mesh.visible = on; if (!on) return; const k = 1 - a.t / a.of; q.d.place(w, a.x, a.z, a.r * (.35 + .65 * k)); q.d.mesh.material.opacity = .2 + .45 * k; q.r.place(w, a.x, a.z, a.r); });
      for (const a of w.m.list) { if (n >= s.n) break; const k = a.r / 1.55, y = at(w, a.x, a.z) + (a.t > 0 ? a.t * a.t * 11 + a.t * 9 : 0), go = a.t < -w.mode.sit ? Math.max(.01, 1 - (-a.t - w.mode.sit) * 2) : 1; if (y < 34) s.iron.setMatrixAt(n++, pose(a.x, y, a.z, 0, a.id * 1.3, a.t > 0 ? Math.sin(a.id + a.t * 3) * .12 : 0, k * go)); } K.hide(s.iron, n);
      s.flat = s.flat.filter(f => (f.t += dt) < 1.4); let p = 0; for (const f of s.flat) { const k = Math.min(1, (1.4 - f.t) * 4); s.pan.setMatrixAt(p, pose(f.x, at(w, f.x, f.z) + .08, f.z, 0, -f.a, 0, 1.15 * k, 1, .85 * k)); s.pan.setColorAt(p++, col.setHex(f.c).convertSRGBToLinear()); } K.hide(s.pan, p);
    },
    event(v, w, e) { const s = v.mv; if (!s) return; if (e.t === 'clang') { v.shake = Math.min(1, v.shake + .13 * e.r); const n = K.still.matches ? 4 : 9; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; s.smoke.add(e.x + Math.cos(a) * e.r, .4, e.z + Math.sin(a) * e.r, 0xd9d4c4, 1.1, .6, Math.cos(a) * 7, Math.sin(a) * 7); } } if (e.t === 'squash') { if (s.flat.length < 8) s.flat.push({ x: e.x, z: e.z, a: e.a, c: K.seat(w, e.id), t: 0 }); burst(s.bits, w, e.x, .6, e.z, 18, [K.seat(w, e.id), C.cream, C.sun], 9, 8); } }
  };
})();
