// The hockey puck and the rings that show sides.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1];
  TT.views.modes.hockey = {
    build(v, w) {
      const g = v.puck = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.95, .95, .4, 32), TT.mat(P.ink, { roughness: .4 })), b = new T.Mesh(new T.CylinderGeometry(.62, .62, .42, 32), TT.mat(P.mustard)), c = new T.Mesh(new T.BoxGeometry(1, .44, .17), TT.mat(P.ink)); a.castShadow = true; g.add(a, b, c); g.scale.set(TT.PUCK / .95, 3.2, TT.PUCK / .95); g.position.y = .74; v.fx.add(g);
      v.rings = w.tubs.map(t => { const m = new T.Mesh(new T.RingGeometry(1.12, 1.4, 32), new T.MeshBasicMaterial({ color: TT.col(TEAM[t.team]) })); m.rotation.x = -Math.PI / 2; m.scale.set(1.36 * TT.PHYS.size, 1.02 * TT.PHYS.size, 1); v.fx.add(m); return m; });
      v.trail = Array.from({ length: 12 }, (_, i) => { const m = new T.Mesh(new T.CircleGeometry(TT.PUCK * .8 * (1 - i / 13), 16), new T.MeshBasicMaterial({ color: TT.col(P.seaLight), transparent: true, opacity: .35 * (1 - i / 12), depthWrite: false })); m.rotation.x = -Math.PI / 2; v.fx.add(m); return m; }); v.path = [];
    },
    update(v, w, dt) {
      const p = w.m.puck; v.puck.visible = !!p; if (p) { v.puck.position.x = p.x; v.puck.position.z = p.z; v.puck.rotation.y += p.spin * dt; v.path.unshift([p.x, p.z]); if (v.path.length > 24) v.path.pop(); } else v.path.length = 0;
      const fast = p && Math.hypot(p.vx, p.vz) > 9; v.trail.forEach((m, i) => { const q = v.path[i * 2]; m.visible = !!(fast && q); if (q) m.position.set(q[0], .03 + i * .001, q[1]); });
      w.tubs.forEach((t, i) => { v.rings[i].visible = t.state === 'drive'; v.rings[i].position.set(t.x, .04, t.z); v.rings[i].rotation.z = -t.a; });
    }
  };
})();
