// The look of Ducklings. Shared pieces are in marks.js.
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

})();
