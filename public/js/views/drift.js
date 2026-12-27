// What a drift looks like: lit tyre smoke, sparks off the back wheels in the colour of the burst that is stored, and a flash when it is let go.
// TT.skids(scene) -> { step(w, dt), event(w, e), clear() }. One mesh each for smoke and sparks, for all eight cars.
(function () {
  const TT = window.TT, T = window.THREE, SMOKE = 110, SPARK = 150, HOT = TT.DRIFTCOL = [0xfff0d0, 0xffb02e, 0xff4fa0]; // nothing stored yet, first burst, second
  TT.skids = s => {
    const mesh = (geo, map, n) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; m.count = 0; s.add(m); return m; };
    const smoke = mesh(new T.PlaneGeometry(1, 1).rotateX(-1), TT.lightSpot(), SMOKE), spark = mesh(new T.BoxGeometry(1, .07, .07), null, SPARK), puffs = [], bits = [], due = Array(8).fill(0), o = new T.Object3D(), c = new T.Color(), still = matchMedia('(prefers-reduced-motion: reduce)'), R = Math.random;
    const put = (l, max, q) => { if (l.length >= max) l.shift(); l.push(q); };
    const fly = (x, y, z, vx, vz, k) => put(bits, SPARK, { x, y, z, vx, vz, vy: 2 + R() * 4, k, age: 0, life: .22 + R() * .25 });
    return {
      clear() { puffs.length = bits.length = 0; },
      event(w, e) { if (e.t !== 'turbo') return; const t = w.tubs[e.id], a = Math.cos(t.a), b = Math.sin(t.a); for (let i = 0; i < (still.matches ? 5 : 22); i++) { const v = 6 + R() * 13, u = (R() - .5) * 7; fly(t.x - a * t.r * 1.3, .5, t.z - b * t.r * 1.3, -a * v - b * u, -b * v + a * u, e.k); } },
      step(w, dt) {
        w.tubs.forEach((t, i) => {
          if (t.state !== 'drive' || t.y > .1) return; const a = Math.cos(t.a), b = Math.sin(t.a), slip = Math.abs(-t.vx * b + t.vz * a), k = TT.driftStage(t); if (slip < 4 && !(t.drift && k)) return;
          due[i] -= dt; if (due[i] > 0) return; due[i] = still.matches ? .16 : .035; const h = (w.floorAt(t.x, t.z) || {}).h || 0, side = R() < .5 ? -1 : 1, x = t.x - a * t.r * 1.1 - b * side * t.r * .7, z = t.z - b * t.r * 1.1 + a * side * t.r * .7;
          put(puffs, SMOKE, { x, y: h + .35, z, vx: t.vx * .18 + (R() - .5), vz: t.vz * .18 + (R() - .5), age: 0, life: .5 + R() * .35, size: (1 + R() * .7) * t.r, k: t.drift ? k : 0 });
          if (t.drift && k) for (let n = 0; n < 2; n++) fly(x, h + .15, z, -a * (4 + R() * 7) + (R() - .5) * 6, -b * (4 + R() * 7) + (R() - .5) * 6, k);
        });
        let n = 0; for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.age += dt; if (q.age > q.life) { puffs.splice(i, 1); continue; } const f = q.age / q.life; q.x += q.vx * dt; q.z += q.vz * dt; q.y += dt * 1.3; o.position.set(q.x, q.y, q.z); o.rotation.set(0, 0, 0); o.scale.setScalar(q.size * (.7 + f * 1.9)); o.updateMatrix(); smoke.setMatrixAt(n, o.matrix); smoke.setColorAt(n++, c.copy(TT.col(q.k ? HOT[q.k] : 0xcfd6d2)).multiplyScalar(.3 * (1 - f) * Math.min(1, f * 9))); }
        smoke.count = n; n = 0;
        for (let i = bits.length - 1; i >= 0; i--) { const q = bits[i]; q.age += dt; if (q.age > q.life) { bits.splice(i, 1); continue; } q.vy -= 22 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y = Math.max(.08, q.y + q.vy * dt); o.position.set(q.x, q.y, q.z); o.rotation.set(0, -Math.atan2(q.vz, q.vx), 0); o.scale.set(.35 + Math.hypot(q.vx, q.vz) * .035, 1, 1); o.updateMatrix(); spark.setMatrixAt(n, o.matrix); spark.setColorAt(n++, c.copy(TT.col(HOT[q.k])).multiplyScalar(1 - q.age / q.life * .7)); }
        spark.count = n; for (const m of [smoke, spark]) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
      }
    };
  };
})();
