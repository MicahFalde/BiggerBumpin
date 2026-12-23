// Buzz saws in any mode (rules: js/saws.js). A housing opens at each end of the lane, arrows light up along the floor from the wall the saw comes
// out of, then a toothed blade as wide as its reach runs the lane, throwing chips. TT.views.saws is driven by views/items.js, which runs in every mode.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, PI = Math.PI, C = P.sawv = { steel: 0xd4dee0, hub: 0xe4572e, tooth: 0xf4f1e6, box: 0xe4572e, trim: 0xf2b632, slit: 0x173a40, on: 0xe4572e, off: 0xf4f1e6, spark: [0xf2b632, 0xf4f1e6, 0xe4572e] };
  const MAX = 6, STEP = 1.7, still = matchMedia('(prefers-reduced-motion: reduce)'); let st = null;
  function bladeGeo(r) { // a flat disc whose rim is cut into hooked teeth
    const n = 14, s = new T.Shape(); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + .72) / n * PI * 2, c = (i + 1) / n * PI * 2; if (!i) s.moveTo(r * .86, 0); s.lineTo(Math.cos(b) * r * 1.16, Math.sin(b) * r * 1.16); s.lineTo(Math.cos(c) * r * .86, Math.sin(c) * r * .86); }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4, h = new T.Path(); h.absarc(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * .13, 0, PI * 2); s.holes.push(h); } // four round holes, so the spin can be seen
    const g = new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-PI / 2); return g;
  }
  function arrowGeo() { const s = new T.Shape(); [[-.5, -.8], [.05, -.8], [.6, 0], [.05, .8], [-.5, .8], [.05, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new T.ShapeGeometry(s); g.rotateX(-PI / 2); return g; }
  function setup(v) {
    const K = TT.vkit, root = new T.Group(); v.fx.add(root); const box = new T.BoxGeometry(1, 1, 1);
    const steel = TT.mat(C.steel, { roughness: .3, metalness: .35 }), hub = TT.mat(C.hub), shell = TT.mat(C.box), trim = TT.mat(C.trim), slit = TT.mat(C.slit), blade = bladeGeo(1), cap = new T.CylinderGeometry(.3, .36, .34, 16);
    const part = (g, m, par, x, y, z, sx, sy, sz) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
    const house = () => { const g = new T.Group(); part(box, shell, g, -.35, .62, 0, .9, 1.25, 3.3); part(box, trim, g, -.35, 1.32, 0, 1.1, .18, 3.6); part(box, slit, g, .12, .6, 0, .06, .42, 2.8); root.add(g); g.visible = false; return g; };
    const units = Array.from({ length: MAX }, () => { const g = new T.Group(), b = part(blade, steel, g, 0, .5, 0, 1, 1, 1), h = part(cap, hub, g, 0, .62, 0, 1, 1, 1); g.visible = false; root.add(g); return { id: -1, g, b, h, ends: [house(), house()] }; });
    const flat = c => new T.MeshBasicMaterial({ color: TT.col(c), transparent: true, opacity: .92, depthWrite: false, side: T.DoubleSide });
    const arrow = arrowGeo(), on = K.inst(v, arrow, flat(C.on), MAX * 40), off = K.inst(v, arrow, flat(C.off), MAX * 40), groove = K.inst(v, new T.BoxGeometry(STEP, .03, .14), TT.mat(C.slit), MAX * 40);
    return { v, root, units, on, off, groove, chips: K.bits(v, new T.TetrahedronGeometry(.13), TT.mat(0xffffff, { roughness: .4 }), 90) };
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const lay = (im, i, x, y, z, a, s) => im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, -a, 0)), S.set(s, 1, s)));
  // How far along a lane from (x,z) towards (dx,dz) the rail is met: that is where the housing stands.
  function gate(w, x, z, dx, dz) {
    let best = 0; for (const s of w.walls) { const ex = s.x2 - s.x1, ez = s.z2 - s.z1, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const q = ((s.x1 - x) * ez - (s.z1 - z) * ex) / den, u = ((s.x1 - x) * dz - (s.z1 - z) * dx) / den; if (u >= -.02 && u <= 1.02 && q > best && q < 5) best = q; }
    return best;
  }
  const api = TT.views.saws = {
    update(v, w, dt) {
      if (!st || st.v !== v || st.root.parent !== v.fx) { if (!w.props.some(p => p.kind === 'saw')) return; st = setup(v); }
      const s = st, saws = w.props.filter(p => p.kind === 'saw').slice(0, MAX); let on = 0, off = 0, gr = 0;
      for (const u of s.units) if (u.id >= 0 && !saws.some(p => p.id === u.id)) { u.id = -1; u.g.visible = false; u.ends.forEach(e => (e.visible = false)); }
      for (const p of saws) {
        let u = s.units.find(q => q.id === p.id); const dx = p.vx / p.v, dz = p.vz / p.v, a = Math.atan2(dz, dx), L = Math.hypot(p.x2 - p.x1, p.z2 - p.z1);
        if (!u) { u = s.units.find(q => q.id < 0); if (!u) continue; u.id = p.id; u.at = [gate(w, p.x1, p.z1, dx, dz), gate(w, p.x2, p.z2, -dx, -dz)]; }
        const k = p.warn > 0 ? 1 - p.warn / p.of : 1, run = p.warn > 0 ? 0 : L - p.go, rise = Math.min(1, k * 5) * Math.min(1, .3 + p.go / 3), h = (x, z) => TT.vkit.floorH(w, x, z), from = u.at[0] + 1.2, to = L - u.at[1] - .8;
        u.ends.forEach((e, i) => { const q = i ? L - u.at[1] : u.at[0], x = p.x1 + dx * q, z = p.z1 + dz * q; e.visible = !w.arena.lanes; e.position.set(x, h(x + (i ? -dx : dx), z + (i ? -dz : dz)), z); e.rotation.y = -a + (i ? PI : 0); e.scale.set(1, rise, 1); });
        for (let d = from; d < to && on < s.on.cap && off < s.off.cap; d += STEP) {
          const x = p.x1 + dx * d, z = p.z1 + dz * d, y = h(x, z), ahead = d > run; lay(s.groove, gr++, x, y + .025, z, a, 1);
          if (ahead) { const lit = (d - from) / (to - from) <= k; if (lit) lay(s.on, on++, x, y + .06, z, a, 1); else lay(s.off, off++, x, y + .05, z, a, .8); }
        }
        const peek = p.warn > 0 ? Math.max(0, 1 - p.warn / .5) : 1, bx = p.warn > 0 ? p.x1 + dx * (u.at[0] - 1 + peek) : p.x, bz = p.warn > 0 ? p.z1 + dz * (u.at[0] - 1 + peek) : p.z;
        u.g.visible = peek > 0; u.g.position.set(bx, h(bx, bz), bz); u.b.scale.set(p.r, 1, p.r); u.b.rotation.y -= dt * (still.matches ? 5 : 19);
        if (p.warn <= 0 && !still.matches && Math.random() < dt * 40) s.chips.add(bx, .3, bz, -dx * 5 + (Math.random() - .5) * 5, 3 + Math.random() * 3, -dz * 5 + (Math.random() - .5) * 5, C.spark[Math.random() * 3 | 0], .5, .7);
      }
      TT.vkit.hide(s.on, on); TT.vkit.hide(s.off, off); TT.vkit.hide(s.groove, gr); s.chips.step(dt, 1);
    },
    event(v, w, e) {
      if (!st || st.v !== v || e.t !== 'sawHit') return; v.shake = Math.min(.8, v.shake + .4); if (still.matches) return;
      for (let i = 0; i < 24; i++) { const a = Math.random() * PI * 2, q = 4 + Math.random() * 7; st.chips.add(e.x, .8, e.z, Math.cos(a) * q, 4 + Math.random() * 5, Math.sin(a) * q, C.spark[i % 3], .7, 1.2); }
    }
  };
})();
