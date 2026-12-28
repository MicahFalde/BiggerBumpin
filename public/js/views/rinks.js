// What makes a rink look like one: the painted lines, the boards, and the snow round the pond. Everything is measured off the same goal line and mouth the physics uses. Called by views/simple.js for a map with paint.
(function () {
  const TT = window.TT, T = window.THREE, S = TT.shapes, PI = Math.PI, RED = 0xc8202f, BLUE = 0x1b57b5;
  const strip = (x1, z1, x2, z2, w) => { const n = Math.hypot(x2 - x1, z2 - z1), a = (z2 - z1) / n * w / 2, b = (x2 - x1) / n * w / 2, s = new T.Shape(); s.moveTo(x1 + a, -(z1 - b)); s.lineTo(x2 + a, -(z2 - b)); s.lineTo(x2 - a, -(z2 + b)); s.lineTo(x1 - a, -(z1 + b)); s.closePath(); return s; };
  const arc = (x, z, r, w, a, b) => { const s = new T.Shape(); s.absarc(x, -z, r, a, b); s.absarc(x, -z, r - w, b, a, true); return s; };
  const ring = (x, z, r, w) => { const s = new T.Shape(); s.absarc(x, -z, r, 0, PI * 2); s.holes.push(new T.Path().absarc(x, -z, r - w, 0, PI * 2, true)); return s; };
  const dot = (x, z, r) => { const s = new T.Shape(); s.absarc(x, -z, r, 0, PI * 2); return s; }, four = f => [1, -1].flatMap(a => [1, -1].flatMap(b => f(a, b)));
  // The badge at center ice.
  function badge(r, ink, glow) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = x.strokeStyle = ink; x.lineJoin = 'round';
    if (glow) { x.shadowColor = ink; x.shadowBlur = 22; }
    x.save(); x.rotate(-.1); x.font = '900 250px Archivo, Arial Black, sans-serif'; x.fillText('BB', 0, 6); x.restore(); x.font = '800 40px Archivo, Arial, sans-serif';
    const ringText = (s, up) => [...s].forEach((l, i) => { const a = (i - (s.length - 1) / 2) * .19 * (up ? 1 : -1); x.save(); x.rotate(a); x.fillText(l, 0, up ? -206 : 206); x.restore(); }); ringText('BIGGER', true); ringText('BUMPIN', false);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .9 })); m.rotation.x = -PI / 2; return m;
  }
  TT.rinkPaint = (m, R, o) => {
    const { GX, GOAL, W } = R, neon = m.paint === 'neon', pond = m.paint === 'pond', { flat, solid, add, G } = o; let n = 0;
    const mark = (l, c, a) => { const q = o.mark(l, c, .014 + n * .002, a); q.renderOrder = n++ - 1; return q; }; // each coat goes on over the last
    const side = (x, k) => { let z = 0; while (z < W && m.area(x, k * z) < -.1) z += .1; return k * z; }, across = (x, w) => strip(x, side(x, -1), x, side(x, 1), w); // a line stops at the boards, wherever they bend
    const ink = m.inks || (neon ? [0xff3f9a, 0x35e0ff, 0x35e0ff] : [RED, BLUE, 0x7cc3ea]), [red, blue] = ink, sheet = neon ? new T.Color(m.floor).multiplyScalar(.62).getHex() : m.floor, a = neon ? .95 : .82, crease = (r, w) => [1, -1].map(e => { const p = e > 0 ? PI / 2 : -PI / 2; if (w) return arc(e * GX, e * R.GZ, r, w, p, p + PI); const s = new T.Shape(); s.absarc(e * GX, -e * R.GZ, r, p, p + PI); return s; });
    if (pond) { // nobody painted this one: scratches, cracks, a shoveled bank, and two boots' worth of a center line
      let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, inside = (x, z, r) => m.area(x, z) < -r, scratch = [], crack = [];
      for (let i = 0; i < 90; i++) { const x = (rnd() - .5) * 170, z = (rnd() - .5) * 92, r = 6 + rnd() * 16, f = rnd() * 6.3; if (inside(x, z, r + 1)) scratch.push(arc(x, z, r, .16 + rnd() * .14, f, f + .5 + rnd() * 1.3)); }
      for (let i = 0; i < 7; i++) { let x = (rnd() - .5) * 130, z = (rnd() - .5) * 60, f = rnd() * 6.3; for (let k = 0; k < 9; k++) { const l = 2.5 + rnd() * 4, X = x + Math.cos(f) * l, Z = z + Math.sin(f) * l; if (!inside(X, Z, 1) || !inside(x, z, 1)) break; crack.push(strip(x, z, X, Z, .34 - k * .03)); x = X; z = Z; f += (rnd() - .5) * 1.5; } }
      mark(crease(GOAL + 3), 0x8fc4dc, .5); mark(crack, 0x5d93a8, .55); mark(scratch, 0xffffff, .75); mark([across(0, 1.1), ...crease(GOAL + 3, .6)], RED, .42); mark([ring(0, 0, 11, .6)], RED, .3);
      const bank = [], pine = []; const fine = l => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5) || 1; return Array.from({ length: k }, (_, j) => [p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); }); // long straight sides get as much snow as curves
      for (const l of m.loops()) { for (const h of l.holes) { const cx = h.reduce((q, p) => q + p[0], 0) / h.length, cz = h.reduce((q, p) => q + p[1], 0) / h.length, R0 = Math.hypot(h[0][0] - cx, h[0][1] - cz); bank.push([cx, cz, R0 * .98]); for (let i = 0; i < 9; i++) { const f = i * .7, k = R0 * (.42 + rnd() * .12); bank.push([cx + Math.cos(f) * (R0 - k * .85), cz + Math.sin(f) * (R0 - k * .85), k]); } pine.push([cx, cz, 1.5], [cx + R0 * .4, cz + R0 * .25, 1]); }
        let run = 0; const out = fine(l.out); out.forEach((p, i) => { const b = out[(i + 1) % out.length], d = Math.hypot(b[0] - p[0], b[1] - p[1]); run -= d; if (run > 0 || !d) return; const nx = (b[1] - p[1]) / d, nz = -(b[0] - p[0]) / d, k = m.area(p[0] + nx, p[1] + nz) > 0 ? 1 : -1, r = 1.7 + rnd() * 1.9, h = r * .75 + .5; run = r * .8; bank.push([p[0] + nx * k * h, p[1] + nz * k * h, r]); if (p[1] < 0 && rnd() < .26) pine.push([p[0] + nx * k * (h + .5), p[1] + nz * k * (h + .5), .8 + rnd() * .6]); }); }
      const M = new T.Matrix4(), Q = new T.Quaternion(), many = (geo, c, l, f) => { const i = new T.InstancedMesh(geo, TT.mat(c, { roughness: .95 }), l.length); l.forEach((p, k) => i.setMatrixAt(k, f(p))); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; G.add(i); }, at = (x, y, z, sx, sy) => M.compose(new T.Vector3(x, y, z), Q, new T.Vector3(sx, sy, sx));
      many(new T.SphereGeometry(1, 14, 8), 0xf7fbfd, bank, p => at(p[0], p[2] > 4 ? 0 : .35, p[1], p[2], p[2] * .42)); // pines stand along the far shore only, where they hide nobody
      for (const [y, r, h] of [[1.9, 1.7, 2.6], [3.3, 1.3, 2.3], [4.6, .85, 1.9]]) many(new T.ConeGeometry(r, h, 9), 0x2c5f4c, pine, p => at(p[0], y * p[2] + (p[2] > 1.4 ? 2 : .4), p[1], p[2], p[2])); many(new T.ConeGeometry(.5, .8, 9), 0xf7fbfd, pine, p => at(p[0], 5.35 * p[2] + (p[2] > 1.4 ? 2 : .4), p[1], p[2], p[2]));
      return;
    }
    const fx = GX * .66, fz = W * .5, bx = GX / 3, r = 10.5, spots = f => four((e, k) => f(e * fx, k * fz));
    mark(crease(GOAL + 3), ink[2], neon ? .22 : .6);
    mark([across(bx, 1.7), across(-bx, 1.7), ring(0, 0, 13, .6)], blue, a);
    mark([across(0, 1.7), across(GX, .5), across(-GX, .5), ...crease(GOAL + 3, .5), ...spots((x, z) => [ring(x, z, r, .5), dot(x, z, 1.1), ...[1, -1].flatMap(s => [1, -1].flatMap(t => [strip(x + s * 1.4, z + t * 1.9, x + s * 4.4, z + t * 1.9, .4), strip(x + s * 1.4, z + t * 1.9, x + s * 1.4, z + t * 4, .4), strip(x + s * 1.3, z + t * r, x + s * 1.3, z + t * (r + 1.8), .4)]))]), ...four((e, k) => [dot(e * (bx - 4), k * fz, 1.1)])], red, a);
    const dash = []; for (let z = -W + 2; z < W - 2; z += 4) if (Math.abs(z + 1) > 14 && m.area(0, z) < -1 && m.area(0, z + 2) < -1) dash.push(strip(0, z, 0, z + 2, .55)); mark(dash, sheet, 1); mark([dot(0, 0, 12.4)], sheet, 1);
    const b = badge(12, '#' + blue.toString(16).padStart(6, '0'), neon); b.position.y = .014 + n * .002; b.renderOrder = n; G.add(b);
    if (!neon) { flat(solid(S.band(m.area, -.62, -.28)), .9, .5, TT.mat(0xf3c11b, { roughness: .5 })); o.mark(solid(S.band(m.area, .2, .62)), blue, 1.13, 1); } // yellow kick plate, blue cap rail
  };
})();
