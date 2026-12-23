// Arena looks. Each arena paints its deck, draws its own rails and moving parts, and sets the pier among its own
// surroundings, all modelled from shared geometry. Repeats are instanced; everything lives in v.arena, so v.load
// disposes it between matches. Nothing taller than a rail stands on the deck or between the deck and the camera.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, C = TT.CELL, A = TT.views.arenas;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2, UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), N = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
  const WHITE = new T.Color(1, 1, 1), BLUE = P.seats[1], GREEN = P.seats[3], PINK = P.seats[4];
  // A colour is a palette hex, or [a, b, t]: palette colour a blended t of the way to palette colour b.
  const tone = c => c == null ? WHITE.clone() : Array.isArray(c) ? TT.col(c[0]).lerp(TT.col(c[1]), c[2]) : TT.col(c);
  const plank = (i, b) => P.deck[(i * 7 + b * 5) % 3];
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647; // same scenery every match
  const mtx = (x, y, z, sx, sy, sz, rx, ry, rz) => { E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); Q.setFromEuler(E); V.set(x, y, z); S.set(sx, sy, sz); return M.compose(V, Q, S); };
  // Give each face of a geometry its own colour, picked from the face's centre: stripes, bands, sectors.
  function painted(geo, pick) {
    const g = geo.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, c = tone(pick(x, y, z));
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); geo.dispose(); return g;
  }
  const sector = (n, a, b) => (x, y, z) => Math.floor((Math.atan2(z, x) + TAU) / TAU * n) % 2 ? a : b;

  function kit(v, w) {
    const G = {
      box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 18), post: new T.CylinderGeometry(1, 1, 1, 8), cone: new T.ConeGeometry(1, 1, 18),
      tri: new T.CylinderGeometry(1, 1, 1, 3), ball: new T.SphereGeometry(1, 14, 10), rock: new T.DodecahedronGeometry(1, 0),
      bowl: new T.SphereGeometry(1, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2), ring: new T.TorusGeometry(1, .09, 6, 32), rim: new T.TorusGeometry(1, .03, 6, 40), flag: new T.ConeGeometry(1, 1, 3)
    };
    const MO = { rock: { flatShading: true, roughness: .95 }, bowl: { side: T.DoubleSide }, flag: { side: T.DoubleSide } };
    const batch = {}, mats = {}, decks = [], K = { G, v, w, t: 0 };
    K.shape = (k, g, o) => { G[k] = g; MO[k] = o; return k; };
    K.mat = (c, o) => { const key = JSON.stringify([c, o]); if (!mats[key]) { const m = TT.mat(P.rail, Object.assign({ roughness: .8 }, o)); m.color.copy(tone(c)); mats[key] = m; } return mats[key]; };
    // Static scenery: put() collects, flush() makes one instanced mesh per shape.
    K.put = (g, c, x, y, z, sx, sy, sz, ry, rx, rz) => (batch[g] = batch[g] || []).push([tone(c), x, y, z, sx, sy == null ? sx : sy, sz == null ? sx : sz, rx, ry, rz]);
    K.flush = () => {
      for (const k in batch) {
        const L = batch[k], im = new T.InstancedMesh(G[k], K.mat(null, MO[k]), L.length);
        L.forEach((q, i) => { im.setMatrixAt(i, mtx(q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9])); im.setColorAt(i, q[0]); });
        im.castShadow = im.receiveShadow = true; im.frustumCulled = false; v.arena.add(im); delete batch[k];
      }
    };
    // Moving repeats: one instanced mesh, placed every frame.
    K.dyn = (g, n, o, shadow = true) => {
      const im = new T.InstancedMesh(G[g], K.mat(null, Object.assign({}, MO[g], o)), n);
      im.castShadow = shadow; im.receiveShadow = !o || !o.transparent; im.frustumCulled = false;
      im.at = (i, x, y, z, sx, sy, sz, ry, rx, rz) => im.setMatrixAt(i, mtx(x, y, z, sx, sy == null ? sx : sy, sz == null ? sx : sz, rx, ry, rz));
      im.off = i => im.setMatrixAt(i, mtx(0, -60, 0, 0, 0, 0));
      im.tint = (i, c) => { im.setColorAt(i, tone(c)); im.instanceColor.needsUpdate = true; };
      im.done = () => { im.instanceMatrix.needsUpdate = true; };
      for (let i = 0; i < n; i++) { im.off(i); im.setColorAt(i, WHITE); }
      v.arena.add(im); return im;
    };
    K.mesh = (g, c, o) => { const m = new T.Mesh(G[g], K.mat(c, Object.assign({}, MO[g], o))); m.castShadow = m.receiveShadow = !(o && o.transparent); return m; };
    K.part = (parent, g, c, x, y, z, sx, sy, sz, ry, rx, rz, o) => { const m = K.mesh(g, c, o); m.position.set(x, y, z); m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.rotation.set(rx || 0, ry || 0, rz || 0, 'YXZ'); parent.add(m); return m; };
    K.group = (x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); v.arena.add(g); return g; };
    // The deck: what sits on a hatch shakes and falls with it.
    const ent = new Map(v.cellList.map((q, i) => [q.key, [q, i]]));
    K.sink = (x, z) => {
      const e = ent.get(Math.floor(x / C) + ',' + Math.floor(z / C)); if (!e) return null; const q = e[0]; if (q.drop > 1.2) return null;
      const c = w.cells.get(q.key); return c && c.state === 'shake' ? -.12 + Math.sin(w.t * 60 + e[1]) * .05 : -q.drop * q.drop * 14;
    };
    K.paint = f => { v.cellList.forEach((q, i) => { const c = w.cells.get(q.key); for (let b = 0; b < 4; b++) { const t = f(c, b, i); if (t != null) v.boards.setColorAt(i * 4 + b, tone(t)); } }); v.boards.instanceColor.needsUpdate = true; };
    // Items ride the hatch they stand on, or the one named in on: [x, z].
    K.onDeck = (g, items, o) => { const im = K.dyn(g, items.length, o); items.forEach((it, i) => im.setColorAt(i, tone(it.c))); decks.push([im, items]); return im; };
    K.tick = dt => {
      K.t += dt;
      for (const [im, items] of decks) { items.forEach((it, i) => { const s = it.on ? K.sink(it.on[0], it.on[1]) : K.sink(it.x, it.z); if (s == null) im.off(i); else im.at(i, it.x, it.y + s, it.z, it.sx, it.sy, it.sz, it.ry, it.rx, it.rz); }); im.done(); }
    };
    // Boards on a slope: each board sits at its own height, tipped to the slope under it.
    K.tilt = (idx, hf) => {
      for (const i of idx) {
        const q = v.cellList[i], c = w.cells.get(q.key); if (!c || c.state !== 'ok') continue;
        for (let b = 0; b < 4; b++) {
          const x = c.x, z = c.z + (b - 1.5) * C / 4, h = hf(x, z);
          N.set(-(hf(x + .05, z) - hf(x - .05, z)) * 10, 1, -(hf(x, z + .05) - hf(x, z - .05)) * 10).normalize(); Q.setFromUnitVectors(UP, N); V.set(x, h - .18, z);
          v.boards.setMatrixAt(i * 4 + b, M.compose(V, Q, ONE));
        }
      }
      v.boards.instanceMatrix.needsUpdate = true;
    };
    // Rim rails, only where the mode closed the rim.
    K.rails = (post, rail, style) => {
      const seen = new Set();
      for (const s of w.walls) if (s.kind === 'rail') {
        const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), mx = (s.x1 + s.x2) / 2, mz = (s.z1 + s.z2) / 2;
        if (style === 'rope') { K.put('box', rail, mx, .74, mz, L, .08, .08, ry); K.put('box', rail, mx, .36, mz, L, .08, .08, ry); }
        else if (style === 'stone') { K.put('box', rail, mx, .86, mz, L + .3, .16, .42, ry); K.put('box', rail, mx, .06, mz, L + .3, .12, .42, ry); }
        else { K.put('box', rail, mx, .84, mz, L + .14, .14, .28, ry); K.put('box', post, mx, .44, mz, L, .07, .1, ry); }
        const n = Math.max(1, Math.round(L / (style === 'stone' ? .75 : 2)));
        for (let k = 0; k <= n; k++) {
          const x = s.x1 + dx * k / n, z = s.z1 + dz * k / n, key = Math.round(x * 4) + ',' + Math.round(z * 4); if (seen.has(key)) continue; seen.add(key);
          if (style === 'stone') { K.put('post', post, x, .45, z, .15, .75, .15); K.put('ball', post, x, .45, z, .2, .16, .2); }
          else K.put('post', post, x, .45, z, .12, .9, .12);
        }
      }
    };
    // Piles under the rim hatches, standing in the sea.
    K.piles = c => { for (const q of w.cells.values()) { if ((q.i * 3 + q.k) % 4) continue; for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!w.cells.has((q.i + di) + ',' + (q.k + dk))) { K.put('post', c, q.x + di * .7, -4.7, q.z + dk * .7, .28, 8.4, .28); break; } } };
    // A plank pier off to the side, below deck height so it never reads as part of the arena.
    K.pier = (x0, z0, x1, z1, top, wood, leg) => {
      for (let z = z0, k = 0; z < z1 - .01; z += .5, k++) K.put('box', [P.deck[k % 3], wood, .35], (x0 + x1) / 2, top - .2, z + .25, x1 - x0, .4, .46);
      for (let x = x0 + .6; x <= x1 - .5; x += 3.4) for (const z of [z0 + .6, z1 - .6]) K.put('post', leg, x, top - 4.8, z, .3, 8.6, .3);
    };
    // Simple buildings, facing the camera (+z).
    K.roof = (x, y, z, len, depth, h, c, alongZ) => K.put('tri', c, x, y + h / 3, z, depth / 2 / .866, len, h / 1.5, alongZ ? 0 : Math.PI / 2, -Math.PI / 2);
    K.house = (x, y, z, wd, h, d, wall, roof, win, rows) => {
      K.put('box', wall, x, y + h / 2, z, wd, h, d); K.roof(x, y + h, z, wd + .4, d + .5, Math.min(3, d * .55), roof);
      const cols = Math.max(1, Math.round(wd / 1.8)); rows = rows || Math.max(1, Math.floor((h - .6) / 2));
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) K.put('box', win, x - wd / 2 + (k + .5) * wd / cols, y + 1.3 + r * 2, z + d / 2 + .02, .7, 1, .08);
    };
    K.boat = (g, len, beam, hull, trim, cabin) => {
      K.part(g, 'bowl', hull, 0, 0, 0, len, beam * .55, beam); K.part(g, 'rim', trim, 0, 0, 0, len, beam, 4, 0, Math.PI / 2);
      for (const u of [-.35, .3]) K.part(g, 'box', [P.under, P.deck[0], .4], len * u, -.12, 0, .3, .08, beam * 1.7);
      if (cabin) { K.part(g, 'box', [P.under, P.deck[0], .5], 0, -.05, 0, len * 1.6, .1, beam * 1.5); K.part(g, 'box', cabin, -len * .15, .5, 0, len * .5, .9, beam * 1.1); }
      return g;
    };
    return K;
  }
  // Boats, buoys and floats ride the swell.
  const bob = (K, list) => { if (calm.matches) return; for (const [g, y, k] of list) { g.position.y = y + Math.sin(K.t * 1.1 + k) * .22; g.rotation.z = Math.sin(K.t * .9 + k * 2) * .04; g.rotation.x = Math.cos(K.t * .8 + k) * .03; } };

  // ---------------------------------------------------------------- Carousel Deck: a fairground ride at the pier end
  A.carousel = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), R = w.arena.radius, IN = w.arena.inner, rnd = seeded(11);
      K.paint((c, b, i) => Math.hypot(c.x, c.z) < IN ? plank(i, b) : [plank(i, b), P.mustard, .4]);
      // The turning ring: painted bands that ride round with it.
      const dec = [];
      if (w.mode.id !== 'paint') for (let s = 0; s < 24; s++) for (let r = IN + 1.1; r < R - 2.8; r += 2) dec.push({ r, a: (s + .5) / 24 * TAU, len: 1.9, wd: r * TAU / 24 * .24, c: s % 2 ? P.coral : P.rail, tan: false });
      for (let s = 0; s < 72; s++) dec.push({ r: R - 1.25, a: s / 72 * TAU, len: (R - 1.25) * TAU / 72 + .03, wd: .34, c: P.coral, tan: true });
      for (let s = 0; s < 44; s++) dec.push({ r: IN + .15, a: s / 44 * TAU, len: (IN + .15) * TAU / 44 + .03, wd: .26, c: P.rail, tan: true });
      K.ring = dec; K.ringMesh = K.dyn('box', dec.length); dec.forEach((d, i) => K.ringMesh.tint(i, d.c));
      K.studs = K.dyn('ball', 48);
      // The hub: a drum with a striped canopy that turns with the ring.
      K.put('cyl', P.coral, 0, .55, 0, 2, 1.1, 2); K.put('cyl', P.rail, 0, 1.02, 0, 2.06, .14, 2.06); K.put('cyl', P.mustard, 0, .07, 0, 2.1, .14, 2.1);
      K.shape('canopy', painted(new T.ConeGeometry(1, 1, 16), sector(16, P.coral, P.rail)), { vertexColors: true, flatShading: true });
      const top = K.top = K.group(0, 0, 0);
      K.part(top, 'canopy', null, 0, 1.6, 0, 2.2, .9, 2.2); K.part(top, 'post', P.rail, 0, 2.9, 0, .1, 2.4, .1); K.part(top, 'ball', P.mustard, 0, 4.15, 0, .22);
      K.pennant = K.part(top, 'flag', P.coral, .45, 3.85, 0, .4, .9, .04, 0, 0, -Math.PI / 2);
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; K.part(top, 'ball', k % 2 ? P.mustard : P.rail, Math.cos(a) * 2.12, 1.18, Math.sin(a) * 2.12, .13); }
      // Mooring poles round the back half carry the bunting; it spans both goal ends, so nothing stands in a mouth.
      const poles = []; for (const d of [163, ...Array.from({ length: 10 }, (_, i) => 197 + i * 146 / 9), 377]) { const a = d * Math.PI / 180; poles.push([Math.cos(a) * (R + 2.4), Math.sin(a) * (R + 2.4)]); }
      K.shape('barber', painted(new T.CylinderGeometry(1, 1, 1, 10, 6), (x, y) => Math.floor((y + .5) * 6) % 2 ? P.coral : P.rail), { vertexColors: true });
      for (const [x, z] of poles) { K.put('post', P.under, x, -4.5, z, .32, 8.6, .32); K.put('barber', null, x, 2.1, z, .26, 4.6, .26); K.put('ball', P.mustard, x, 4.55, z, .3); }
      K.bunt = []; const flagCols = [P.coral, P.mustard, P.rail, BLUE];
      for (let p = 0; p < poles.length - 1; p++) {
        const [x1, z1] = poles[p], [x2, z2] = poles[p + 1], L = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1);
        for (let k = 0; k < 6; k++) { const u0 = k / 6, u1 = (k + 1) / 6, y0 = 4.35 - Math.sin(u0 * Math.PI) * .8, y1 = 4.35 - Math.sin(u1 * Math.PI) * .8; K.put('box', P.ink, x1 + (x2 - x1) * (u0 + u1) / 2, (y0 + y1) / 2, z1 + (z2 - z1) * (u0 + u1) / 2, L / 6 + .05, .04, .04, ry, 0, Math.atan2(y1 - y0, L / 6)); }
        const nf = Math.round(L / .93); for (let k = 1; k < nf; k++) { const u = k / nf; K.bunt.push({ x: x1 + (x2 - x1) * u, z: z1 + (z2 - z1) * u, y: 4.3 - Math.sin(u * Math.PI) * .8, ry, c: flagCols[(p * 7 + k) % 4] }); }
      }
      K.buntMesh = K.dyn('flag', K.bunt.length); K.bunt.forEach((b, i) => K.buntMesh.tint(i, b.c));
      // The fair on a lower pier behind: a big wheel, striped tents, a spiral slide tower, lamps.
      const FT = -2.2; const FZ = 19 - R; K.pier(-34, FZ - 32, 34, FZ - 22.2, FT, P.under, P.under);
      const wx = -13, wy = 6.4, wz = FZ - 28.5;
      for (const s of [-1, 1]) for (const dz of [-1.1, 1.1]) K.put('box', [P.rail, P.ink, .25], wx + s * 1.9, (FT + wy) / 2, wz + dz, .3, wy - FT + .6, .3, 0, 0, s * .28);
      const wheel = K.wheel = K.group(wx, wy, wz);
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; K.part(wheel, 'box', P.rail, Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0, 5.8, .12, .12, 0, 0, a); }
      for (let k = 0; k < 28; k++) { const a = (k + .5) / 28 * TAU; K.part(wheel, 'box', k % 2 ? P.mustard : P.coral, Math.cos(a) * 5.9, Math.sin(a) * 5.9, 0, 1.4, .28, .28, 0, 0, a + Math.PI / 2); }
      K.part(wheel, 'cyl', P.coral, 0, 0, 0, .6, .8, .6, 0, Math.PI / 2);
      K.cars = K.dyn('box', 8); for (let k = 0; k < 8; k++) K.cars.tint(k, [P.coral, P.mustard, BLUE, GREEN][k % 4]);
      K.shape('tentTop', painted(new T.ConeGeometry(1, 1, 14), sector(14, P.coral, P.rail)), { vertexColors: true, flatShading: true });
      K.shape('tentWall', painted(new T.CylinderGeometry(1, 1, 1, 14), sector(14, P.rail, P.mustard)), { vertexColors: true, flatShading: true });
      for (const [x, z, r] of [[-3.5, FZ - 26, 2.4], [4, FZ - 27, 2.9]]) { K.put('tentWall', null, x, FT + .9, z, r, 1.8, r); K.put('tentTop', null, x, FT + 2.9, z, r * 1.1, 2.2, r * 1.1); K.put('post', P.rail, x, FT + 4.4, z, .07, 1.2, .07); K.put('flag', P.mustard, x + .35, FT + 4.75, z, .3, .7, .03, 0, 0, -Math.PI / 2); }
      K.shape('bands', painted(new T.CylinderGeometry(.8, 1, 1, 16, 8), (x, y) => Math.floor((y + .5) * 8) % 2 ? P.rail : P.coral), { vertexColors: true });
      const hx = 13, hz = FZ - 27; K.put('bands', null, hx, FT + 4.5, hz, 1.5, 9, 1.5); K.put('cone', P.coral, hx, FT + 10, hz, 1.8, 2, 1.8); K.put('post', P.rail, hx, FT + 11.4, hz, .07, 1, .07); K.put('flag', P.mustard, hx + .35, FT + 11.7, hz, .3, .7, .03, 0, 0, -Math.PI / 2);
      for (let k = 0; k < 50; k++) { const u = k / 50, a = u * TAU * 2.2, r = 2.4; K.put('box', P.mustard, hx + Math.cos(a) * r, FT + 8 - u * 7.6, hz + Math.sin(a) * r, 1, .12, .75, -a - Math.PI / 2, 0, -.2); }
      K.put('box', BLUE, 21, FT + 1.2, FZ - 24.5, 2.2, 2.4, 1.8); K.roof(21, FT + 2.4, FZ - 24.5, 2.6, 2.3, .9, P.rail);
      for (let x = -32; x <= 32; x += 8) { K.put('post', P.ink, x, FT + 1.7, FZ - 22.7, .08, 3.4, .08); K.put('ball', P.mustard, x, FT + 3.5, FZ - 22.7, .26); }
      // Side quays: a kiosk and stacked deckchairs on the left, a pedal-boat landing on the right.
      const FX = R + 8.5; K.pier(-R - 12, -8, -R - 4.4, 8, FT, P.under, P.under); K.pier(R + 4.4, -4, R + 10, 4, FT, P.under, P.under);
      K.put('box', P.coral, -FX, FT + 1.3, -3.5, 3, 2.6, 2.6); K.put('box', P.rail, -FX, FT + 1.1, -2.15, 2.4, .9, .1);
      for (let s = 0; s < 6; s++) K.put('box', s % 2 ? P.rail : P.mustard, -FX - 1.5 + (s + .5) * .5, FT + 2.75, -1.75, .5, .07, 1.1, 0, .3);
      K.roof(-FX, FT + 2.6, -3.5, 3.3, 2.9, .9, P.mustard);
      for (let k = 0; k < 4; k++) for (let h = 0; h < 5; h++) K.put('box', h % 2 ? P.rail : [P.seats[1], P.rail, .2], -FX - 1.1 + k * 1.3, FT + .12 + h * .16, 3.5, 1, .08, 1.6, 0, .08);
      // Buoys bobbing off the front, pedal boats at the landing, a far shore with beach huts.
      K.bobs = [];
      for (const [x, z, c] of [[-17, R + 3, P.coral], [-5, R + 5, P.rail], [10, R + 4, P.coral], [22, R + 2, P.rail], [-R - 5, 14, P.mustard], [R + 7, 12, P.mustard]]) { const g = K.group(x, -7.6, z); K.part(g, 'ball', c, 0, 0, 0, .7); K.part(g, 'post', P.ink, 0, .9, 0, .06, 1.2, .06); K.bobs.push([g, -7.6, x * .3]); }
      for (const [z, c, k] of [[-2.2, P.mustard, 1], [2.2, BLUE, 3]]) { const g = K.boat(K.group(R + 12.5, -7.5, z), 1.6, .9, c, P.rail); K.bobs.push([g, -7.5, k]); }
      shore(K, -54, [P.coral, BLUE, P.mustard, GREEN, P.rail], 5);
      K.rails(P.rail, P.mustard); K.piles(P.under); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak, a = w.a, ang = a.ang || 0, R = w.arena.radius; K.tick(dt);
      K.ring.forEach((d, i) => { const t = d.a + ang, x = Math.cos(t) * d.r, z = Math.sin(t) * d.r, s = K.sink(x, z); if (s == null) K.ringMesh.off(i); else K.ringMesh.at(i, x, .02 + s, z, d.len, .05, d.wd, -t + (d.tan ? Math.PI / 2 : 0)); });
      K.ringMesh.done();
      const chase = calm.matches ? 0 : Math.floor(K.t * 6);
      for (let k = 0; k < 48; k++) { const t = k / 48 * TAU + ang, x = Math.cos(t) * (R - .6), z = Math.sin(t) * (R - .6), s = K.sink(x, z); if (s == null) K.studs.off(k); else K.studs.at(k, x, .06 + s, z, .17, .1, .17); }
      if (K.lastChase !== chase) { K.lastChase = chase; for (let k = 0; k < 48; k++) K.studs.tint(k, (k + chase) % 3 ? P.mustard : P.rail); }
      K.studs.done();
      K.top.rotation.y = -ang;
      const breeze = calm.matches ? 0 : 1;
      K.pennant.rotation.y = Math.sin(K.t * 5) * .3 * breeze;
      K.bunt.forEach((b, i) => K.buntMesh.at(i, b.x, b.y, b.z, .22, .5, .03, b.ry, Math.PI + Math.sin(K.t * 4.5 + i * .9) * .35 * breeze));
      K.buntMesh.done();
      K.wheel.rotation.z = K.t * .12;
      for (let k = 0; k < 8; k++) { const t = k / 8 * TAU + K.t * .12; K.cars.at(k, K.wheel.position.x + Math.cos(t) * 5.9, K.wheel.position.y + Math.sin(t) * 5.9 - 1, K.wheel.position.z + .8, 1.1, 1, 1); }
      K.cars.done(); bob(K, K.bobs);
    },
    event(v, w, e) { if (e.t === 'arena' && e.what === 'reverse' && !calm.matches) v.ak.lastChase = -1; }
  };

  // A far shore across the water: sand, a row of huts, low hills.
  function shore(K, z, huts, seed) {
    const rnd = seeded(seed);
    K.put('box', [P.mustard, P.rail, .45], 0, -7.7, z - 5, 230, .9, 12);
    for (let i = 0; i < 16; i++) K.put('ball', [GREEN, P.haze, .45], -130 + i * 17 + rnd() * 6, -8, z - 15 - rnd() * 6, 12 + rnd() * 8, 5 + rnd() * 5, 7 + rnd() * 4);
    for (let i = 0; i < 26; i++) { const x = -60 + i * 4.8 + rnd(), h = 1.4 + rnd() * .5; K.put('box', huts[i % huts.length], x, -7.3 + h / 2, z - 2, 1.8, h, 1.6); K.roof(x, -7.3 + h, z - 2, 2.1, 1.9, .8, P.rail); }
  }

  // ---------------------------------------------------------------- Fish Market: a cool wet quay of belts and ice
  A.market = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), B = TT.MARKET_BELTS, { x: HX, z: HZ } = w.arena.half, N = K.per = Math.round(B[0].x1 - B[0].x0), rnd = seeded(23); // N: slats a belt, one a unit
      const onBelt = c => B.some(b => c.z > b.z0 && c.z < b.z1 && c.x > b.x0 && c.x < b.x1);
      K.paint((c, b, i) => onBelt(c) ? [P.ink, P.sea, .18 + (b % 2) * .08] : [plank(i, b), P.haze, .38]);
      // Belts: slats that run, rollers at each end, a guide either side, a hatch at each end.
      K.slats = K.dyn('box', B.length * N, null, false); for (let i = 0; i < B.length * N; i++) K.slats.tint(i, [P.rail, P.ink, .4]);
      const guide = [], roll = [], hatch = [];
      for (const b of B) {
        for (let x = b.x0 + 1; x < b.x1; x += 2) for (const z of [b.z0 + .1, b.z1 - .1]) guide.push({ x, y: .12, z, sx: 2, sy: .22, sz: .16, c: P.mustard });
        for (const x of [b.x0 + .25, b.x1 - .25]) roll.push({ x, y: .02, z: (b.z0 + b.z1) / 2, sx: .24, sy: 1.85, sz: .24, rx: Math.PI / 2, c: [P.rail, P.ink, .3] });
        const down = b.v > 0 ? b.x1 - .9 : b.x0 + .9, up = b.v > 0 ? b.x0 + 1.2 : b.x1 - 1.2, zc = (b.z0 + b.z1) / 2;
        hatch.push({ x: down, y: .03, z: zc, sx: 1.1, sy: .06, sz: 3.4, c: P.ink }, { x: up, y: .03, z: zc, sx: 1.6, sy: .06, sz: 3.4, c: [P.ink, P.sea, .4] });
        for (const x of [down, up]) for (const s of [-1, 1]) hatch.push({ x: x + s * (x === down ? .6 : .85), y: .05, z: zc, sx: .12, sy: .1, sz: 3.6, c: P.mustard });
      }
      K.onDeck('box', guide); K.onDeck('post', roll); K.onDeck('box', hatch);
      // Ice tables on the middle walk.
      const tab = [], leg = [], fish = [];
      for (const s of w.walls) if (s.kind === 'table') {
        tab.push({ x: s.x1, y: .82, z: 0, sx: 1.8, sy: .2, sz: 3.9, c: [P.rail, P.ink, .25] }, { x: s.x1, y: .97, z: 0, sx: 1.5, sy: .12, sz: 3.6, c: [P.seaLight, P.rail, .55] });
        for (const dx of [-.7, .7]) for (const dz of [-1.6, 1.6]) leg.push({ x: s.x1 + dx, y: .4, z: dz, sx: .08, sy: .8, sz: .08, c: P.ink });
        for (let k = 0; k < 5; k++) fish.push({ x: s.x1 + (k % 2 ? .3 : -.3), y: 1.08, z: -1.4 + k * .7, sx: .55, sy: .13, sz: .17, ry: (k % 2 ? .3 : -.3), c: k % 2 ? P.coral : [P.rail, P.seaLight, .4] });
      }
      K.onDeck('box', tab); K.onDeck('post', leg); K.onDeck('ball', fish);
      // Crates: a wooden box, a dark band, ice on top, two fish.
      const n = w.a.crates.length;
      K.cb = K.dyn('box', n); K.cband = K.dyn('box', n); K.cice = K.dyn('box', n); K.cfish = K.dyn('ball', n * 2);
      for (let i = 0; i < n; i++) { K.cb.tint(i, [P.mustard, P.under, .4]); K.cband.tint(i, P.under); K.cice.tint(i, [P.seaLight, P.rail, .6]); K.cfish.tint(i * 2, P.coral); K.cfish.tint(i * 2 + 1, [P.rail, P.seaLight, .3]); }
      K.cv = w.a.crates.map(() => ({ st: 'ride', k: 1, x: 0, z: 0, a: 0, j: 0 }));
      // The quay's back: a row of stalls under striped awnings, the fish hall behind them.
      const QT = -2.2; K.pier(-HX - 16, -HZ - 15, HX + 16, -HZ - 2.5, QT, P.under, P.under);
      const awn = [[P.coral, P.rail], [BLUE, P.rail], [P.mustard, P.rail], [GREEN, P.rail], [P.coral, P.mustard]];
      [-30, -20, -10, 0, 10, 20, 30].forEach((x, k) => {
        const z = -HZ - 5; K.put('box', [P.rail, P.seaLight, .3], x, QT + .55, z, 5.4, 1.1, 1.6); K.put('box', [P.seaLight, P.rail, .55], x, QT + 1.16, z, 5.1, .12, 1.3);
        for (let f = 0; f < 7; f++) K.put('ball', f % 3 ? P.coral : [P.rail, P.seaLight, .3], x - 2.2 + f * .72, QT + 1.3, z + (f % 2 ? .2 : -.2), .32, .1, .1, f % 2 ? .4 : -.4);
        for (const dx of [-2.6, 2.6]) for (const dz of [-.9, .9]) K.put('post', P.rail, x + dx, QT + 1.5, z + dz, .07, 3, .07);
        for (let s = 0; s < 6; s++) K.put('box', awn[k % 5][s % 2], x - 2.75 + (s + .5) * 5.5 / 6, QT + 3.15, z + .2, 5.5 / 6, .08, 2.7, 0, .28);
      });
      K.house(0, QT, -HZ - 11, 66, 5.5, 5, [BLUE, P.rail, .62], [P.coral, P.under, .3], [P.ink, P.sea, .3], 2);
      for (const x of [-24, -12, 0, 12, 24]) K.put('box', P.ink, x, QT + 1.4, -HZ - 8.45, 2.6, 2.8, .1);
      // Side quays: stacked crates, barrels, pots; a small derrick on the right.
      K.pier(-HX - 18, -HZ + 1, -HX - 4.6, HZ - 1, QT, P.under, P.under); K.pier(HX + 4.6, -HZ + 1, HX + 18, HZ - 1, QT, P.under, P.under);
      for (let i = 0; i < 34; i++) { const x = (i % 2 ? -1 : 1) * (HX + 6.3 + rnd() * 10), z = -HZ + 3 + rnd() * (HZ * 2 - 6), hgt = 1 + Math.floor(rnd() * 3); for (let h = 0; h < hgt; h++) K.put('box', [P.mustard, P.under, .3 + rnd() * .3], x, QT + .5 + h * 1.02, z, 1.6, 1, 1.6, rnd() * .4); }
      for (let i = 0; i < 12; i++) { const x = -HX - 6.3 - rnd() * 10, z = -HZ + 3 + rnd() * (HZ * 2 - 6); if (i % 2) { K.put('cyl', [P.under, P.coral, .25], x, QT + .65, z, .5, 1.3, .5); K.put('ring', P.ink, x, QT + 1, z, .52, .52, .6, 0, Math.PI / 2); } else { K.put('cyl', [P.ink, P.seaLight, .35], x, QT + .45, z, .65, .9, .65); K.put('ring', P.mustard, x, QT + .9, z, .62, .62, 1, 0, Math.PI / 2); } }
      for (let i = 0; i < 4; i++) K.put('cyl', [P.ink, P.seaLight, .3], HX + 6.5 + i * 1.5, QT + .3, -HZ + 2.5, .5, .6, .5);
      // Fishing boats tied up off the front.
      K.bobs = [];
      for (const [x, z, hull, k] of [[-HX + 4, HZ + 6.5, P.coral, 0], [HX - 3, HZ + 8, BLUE, 2]]) {
        const g = K.boat(K.group(x, -7.4, z), 3.6, 1.5, hull, P.rail, P.rail);
        K.part(g, 'post', P.rail, .8, 2.2, 0, .08, 4.4, .08); K.part(g, 'box', P.ink, -.55, 1.1, 0, 1.4, .25, 1.4); K.bobs.push([g, -7.4, k]);
      }
      shore(K, -52, [BLUE, P.rail, P.seaLight, P.coral], 9);
      K.rails(P.ink, [BLUE, P.rail, .2]); K.piles(P.under); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak, B = TT.MARKET_BELTS, a = w.a; K.tick(dt);
      B.forEach((b, k) => { const L = b.x1 - b.x0; for (let i = 0; i < K.per; i++) { const x = b.x0 + (((i + (a.t || 0) * b.v) % L) + L) % L, z = (b.z0 + b.z1) / 2, s = K.sink(x, z), n = k * K.per + i; if (s == null) K.slats.off(n); else K.slats.at(n, x, .02 + s, z, .2, .05, 3.6); } });
      K.slats.done();
      a.crates.forEach((c, i) => {
        const cv = K.cv[i];
        if (c.state !== cv.st) { cv.k = 0; cv.from = cv.st; cv.st = c.state; }
        cv.k += dt; cv.j = Math.max(0, cv.j - dt);
        let x = c.x, z = c.z, y = c.y, tip = 0, show = true;
        if (c.state === 'ride') { const s = K.sink(x, z); y = s == null ? 0 : s; if (cv.from === 'wait' && cv.k < .35) y -= 1.6 * (1 - cv.k / .35); }
        else if (c.state === 'fall') tip = y * .25;
        else if (cv.from === 'ride' && cv.k < .3) { x = cv.x; z = cv.z; y = -cv.k * cv.k * 18; }
        else show = false;
        if (c.state !== 'wait') { cv.x = x; cv.z = z; }
        const ry = -c.a, wob = cv.j * Math.sin(K.t * 40) * .08;
        if (!show) { K.cb.off(i); K.cband.off(i); K.cice.off(i); K.cfish.off(i * 2); K.cfish.off(i * 2 + 1); return; }
        K.cb.at(i, x, y + .5, z, 1.7, 1, 1.7, ry + wob, tip); K.cband.at(i, x, y + .62, z, 1.76, .16, 1.76, ry + wob, tip); K.cice.at(i, x, y + 1.02, z, 1.5, .1, 1.5, ry + wob, tip);
        for (const f of [0, 1]) { const o = f ? .35 : -.35, fx = x + Math.cos(-ry) * o, fz = z + Math.sin(-ry) * o; K.cfish.at(i * 2 + f, fx, y + 1.13, fz, .17, .12, .55, ry + (f ? .25 : -.2), tip); }
      });
      K.cb.done(); K.cband.done(); K.cice.done(); K.cfish.done();
      bob(K, K.bobs);
    },
    event(v, w, e) { if (e.t === 'arena' && e.what === 'crate') { let best = 0, bd = 9; w.a.crates.forEach((c, i) => { const d = Math.hypot(c.x - e.x, c.z - e.z); if (d < bd) { bd = d; best = i; } }); v.ak.cv[best].j = Math.min(.4, e.power * .03); } }
  };

  // ---------------------------------------------------------------- Lighthouse Rock: bleached boards on a sandstone stack
  const SAND = [P.under, P.haze, .5];
  A.lighthouse = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), hf = TT.lighthouseHeight, H = (x, z) => hf(x, z)[0], { x: RX, z: RZ } = K.half = w.arena.half, rnd = seeded(31);
      K.paint((c, b, i) => { const h = H(c.x, c.z); return h > 1.59 ? [plank(i, b), P.mustard, .18] : h > 0 ? [plank(i, b), b % 2 ? P.mustard : P.rail, .3] : [plank(i, b), P.seaLight, .3]; });
      K.slope = []; K.H = H;
      v.cellList.forEach((q, i) => { const c = w.cells.get(q.key), h = H(c.x, c.z); if (h > 0 && h < 1.59) K.slope.push(i); });
      // Sandstone under every raised hatch; it shows as cliff where the deck steps.
      const ped = [];
      for (const c of w.cells.values()) { const lo = Math.min(H(c.x - .9, c.z - .9), H(c.x + .9, c.z + .9), H(c.x - .9, c.z + .9), H(c.x + .9, c.z - .9)); if (H(c.x, c.z) > 0) { const top = lo - .32, bot = -.9; ped.push({ x: c.x, y: (top + bot) / 2, z: c.z, sx: 1.98, sy: top - bot, sz: 1.98, c: [P.under, P.haze, .3 + ((c.i * 3 + c.k) % 3) * .07] }); } }
      K.onDeck('box', ped);
      // Rope posts along every cliff edge, standing on the high side.
      const posts = [], ropes = [];
      for (const s of w.walls) if (s.kind === 'cliff') {
        const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 1.6)), nx = dz / L, nz = -dx / L;
        for (let k = 0; k <= n; k++) { const x = s.x1 + dx * k / n, z = s.z1 + dz * k / n, a = H(x + nx * .2, z + nz * .2), b = H(x - nx * .2, z - nz * .2), side = a > b ? 1 : -1; posts.push({ x: x + nx * .2 * side, y: Math.max(a, b) + .4, z: z + nz * .2 * side, sx: .1, sy: .8, sz: .1, c: [P.under, P.rail, .2] }); }
        for (let k = 0; k < n; k++) { const x = s.x1 + dx * (k + .5) / n, z = s.z1 + dz * (k + .5) / n, a = H(x + nx * .2, z + nz * .2), b = H(x - nx * .2, z - nz * .2), side = a > b ? 1 : -1, h0 = Math.max(H(s.x1 + dx * k / n + nx * .2 * side, s.z1 + dz * k / n + nz * .2 * side), 0), h1 = Math.max(H(s.x1 + dx * (k + 1) / n + nx * .2 * side, s.z1 + dz * (k + 1) / n + nz * .2 * side), 0); ropes.push({ x: x + nx * .2 * side, y: (h0 + h1) / 2 + .66, z: z + nz * .2 * side, sx: L / n, sy: .06, sz: .06, ry: -Math.atan2(dz, dx), rz: Math.atan2(h1 - h0, L / n), c: P.coral }); }
      }
      K.onDeck('post', posts); K.onDeck('box', ropes);
      // Wind: streaks blowing over the rock, the way the wind goes.
      const sr = Math.random; K.streaks = Array.from({ length: 90 }, () => ({ x: (sr() * 2 - 1) * (RX + 12), z: (sr() * 2 - 1) * (RZ + 13), y: .7 + sr() * 1.3, k: .6 + sr() * .7 }));
      K.streak = K.dyn('box', 90, { transparent: true, opacity: .55, depthWrite: false }, false); for (let i = 0; i < 90; i++) K.streak.tint(i, P.rail);
      // The lighthouse on its own stack behind the deck, a keeper's cottage beside it.
      const lx = 9, lz = -RZ - 4.5;
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 3.2 + rnd() * 2; K.put('rock', [SAND[0], SAND[1], .35 + rnd() * .25], lx - 3.5 + Math.cos(a) * r * 1.4, -4.6 + rnd() * 2.6, lz - 1 + Math.sin(a) * r * .7, 1.4 + rnd(), 3 + rnd() * 1.5, 1.4 + rnd(), rnd() * 3); }
      K.put('cyl', SAND, lx - 3.5, -1.1, lz - .8, 5.8, 1.2, 2.9);
      K.shape('tower', painted(new T.CylinderGeometry(.72, 1, 1, 20, 6), (x, y) => Math.floor((y + .5) * 6) % 2 ? P.coral : P.rail), { vertexColors: true });
      K.put('tower', null, lx, -.5 + 6, lz, 2.4, 12, 2.4); K.put('cyl', [P.ink, P.sea, .3], lx, 11.7, lz, 2.3, .3, 2.3); K.put('ring', P.ink, lx, 12.4, lz, 2.2, 2.2, 1, 0, Math.PI / 2);
      K.put('cyl', [P.seaLight, P.rail, .5], lx, 12.8, lz, 1.25, 1.9, 1.25); K.put('cone', P.coral, lx, 14.4, lz, 1.55, 1.4, 1.55); K.put('ball', P.mustard, lx, 15.2, lz, .25);
      const lamp = K.mesh('ball', P.sun, { emissive: TT.col(P.sun), emissiveIntensity: .9 }); lamp.position.set(lx, 12.8, lz); lamp.scale.setScalar(.6); v.arena.add(lamp);
      K.beam = K.group(lx, 12.8, lz); K.part(K.beam, 'cone', P.sun, 0, 0, -9, 1.6, 18, 1.6, 0, Math.PI / 2, 0, { transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide }).castShadow = false;
      K.sock = K.group(lx, 15.4, lz); K.part(K.sock, 'post', P.rail, 0, -.3, 0, .05, .7, .05);
      K.shape('sock', painted(new T.CylinderGeometry(.35, 1, 1, 10, 5, true), (x, y) => Math.floor((y + .5) * 5) % 2 ? P.coral : P.rail), { vertexColors: true, side: T.DoubleSide });
      K.sockBody = K.part(K.sock, 'sock', null, 1, 0, 0, .35, 2, .35, 0, 0, -Math.PI / 2);
      K.house(lx - 6.5, -.5, lz - 1, 4, 2.6, 2.6, P.rail, [P.coral, P.under, .3], [P.ink, P.sea, .3], 1); K.put('box', P.rail, lx - 5.3, -.5 + 4.1, lz - 1, .5, 1.2, .5);
      // Rocks ring the deck; tufts of grass on the taller ones lean with the wind.
      K.tufts = [];
      for (let i = 0; i < 48; i++) {
        const a = i / 55 * TAU + rnd() * .1, back = Math.sin(a) < .2, e = 1.06 + rnd() * .1, x = Math.cos(a) * RX * e, z = Math.sin(a) * RZ * e;
        if (!back && Math.abs(Math.cos(a)) < .5) continue;
        const top = back ? -1.4 - rnd() * 1.6 : -4.5 - rnd() * 2, s = .8 + rnd() * .9; K.put('rock', [SAND[0], SAND[1], .3 + rnd() * .3], x, top - s * .8, z, s * 1.4, s * 1.8, s * 1.2, rnd() * 3);
        if (back && rnd() < .6) K.tufts.push([x, top + s * .4, z]);
      }
      K.tuft = K.dyn('cone', K.tufts.length * 3, null, false); for (let i = 0; i < K.tufts.length * 3; i++) K.tuft.tint(i, [GREEN, P.mustard, (i % 3) * .2]);
      K.bobs = []; const g = K.boat(K.group(-RX + 4, -7.5, RZ + 3), 1.8, .8, BLUE, P.rail); K.bobs.push([g, -7.5, 1]);
      shore(K, -56, [P.rail, P.coral, P.rail, BLUE], 17);
      K.rails(P.rail, P.ink, 'rope'); K.piles([P.under, P.mustard, .2]); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak, a = w.a, { x: RX, z: RZ } = K.half, WX = RX + 12, WZ = RZ + 13, dir = a.dir || 0, str = a.str || 0, c = Math.cos(dir), s = Math.sin(dir); K.tick(dt); K.tilt(K.slope, K.H);
      const run = calm.matches ? .35 : 1;
      K.streaks.forEach((q, i) => {
        q.x += c * (8 + 18 * str) * q.k * dt * run; q.z += s * (8 + 18 * str) * q.k * dt * run;
        if (q.x > WX) q.x -= WX * 2; if (q.x < -WX) q.x += WX * 2; if (q.z > WZ) q.z -= WZ * 2; if (q.z < -WZ) q.z += WZ * 2;
        const ex = (q.x / RX) ** 2 + (q.z / RZ) ** 2, h = ex < 1 ? Math.max(0, K.H(q.x, q.z)) : 0;
        K.streak.at(i, q.x, h + q.y, q.z, (1 + 3 * str) * q.k, .05, .07, -dir);
      });
      K.streak.done();
      const droop = (1 - str) * .9; K.sock.rotation.y = -dir; K.sockBody.rotation.z = -Math.PI / 2 - droop; K.sockBody.position.set(Math.cos(droop), -Math.sin(droop), 0);
      K.beam.rotation.y = K.t * .5;
      K.tufts.forEach(([x, y, z], i) => { for (let k = 0; k < 3; k++) K.tuft.at(i * 3 + k, x + (k - 1) * .35, y + .3, z + (k % 2) * .2, .14, .8, .14, 0, s * str * .7, -c * str * .7); });
      K.tuft.done(); bob(K, K.bobs);
    }
  };

  // ---------------------------------------------------------------- Boatyard: slipways round a mast, hulls on the hard
  A.boatyard = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), arms = TT.BOATYARD_ARMS, { x: LX, z: LZ, wx: WX, wz: WZ } = w.arena.half, rnd = seeded(41), F = (x, z) => { const f = w.arena.floor(w, x, z); return f.h; };
      const onPlank = c => arms.some(A => { const u = c.x * A.ux + c.z * A.uz; return u > A.piv - A.half && u < A.piv + A.half && Math.abs(c.x * A.uz - c.z * A.ux) < A.wide; });
      K.paint((c, b, i) => onPlank(c) ? [plank(i, b), P.rail, .2] : Math.abs(c.x) < WX && Math.abs(c.z) < WZ ? [plank(i, b), P.under, .32] : [plank(i, b), GREEN, .1]);
      K.planks = []; v.cellList.forEach((q, i) => { if (onPlank(w.cells.get(q.key))) K.planks.push(i); }); K.F = F;
      // Pivot logs under each seesaw, poking out either side; a log goes down with the middle of its plank.
      const logs = [];
      for (const A of arms) {
        const on = [A.ux * A.piv, A.uz * A.piv], turn = { y: -.6, ry: A.ux ? 0 : Math.PI / 2, rx: Math.PI / 2, on };
        logs.push({ ...turn, x: on[0], z: on[1], sx: .42, sy: A.wide * 2 + .8, sz: .42, c: [P.under, P.ink, .2] });
        for (const s of [-1, 1]) logs.push({ ...turn, x: on[0] + A.uz * s * (A.wide + .45), z: on[1] + A.ux * s * (A.wide + .45), sx: .46, sy: .12, sz: .46, c: P.mustard });
      }
      K.onDeck('cyl', logs);
      // The mast and the swinging boom.
      K.put('cyl', P.mustard, 0, .25, 0, .78, .5, .78); K.put('post', [P.under, P.rail, .25], 0, 2.8, 0, .3, 5.6, .3); K.put('box', [P.under, P.rail, .25], 0, 4.7, 0, 1.8, .14, .14);
      K.mastFlag = K.part(K.group(0, 5.6, 0), 'flag', P.coral, .5, 0, 0, .35, 1, .04, 0, 0, -Math.PI / 2);
      const boom = K.boom = K.group(0, 1.05, 0), BL = w.arena.boom;
      K.part(boom, 'cyl', [P.under, P.mustard, .3], BL / 2 + .4, 0, 0, .2, BL - .6, .2, 0, 0, Math.PI / 2); K.part(boom, 'cyl', P.rail, BL / 2 + .1, .34, 0, .36, BL - 1.8, .3, 0, 0, Math.PI / 2);
      for (let k = 0; k < 7; k++) K.part(boom, 'ring', P.coral, 1.6 + k * (BL - 2.5) / 6.4, .3, 0, .42, .42, .9, Math.PI / 2);
      K.part(boom, 'ball', P.mustard, BL + .1, 0, 0, .3); K.part(boom, 'box', P.ink, 1.1, 1.3, 0, 3, .04, .04, 0, 0, -1);
      K.arrow = K.dyn('box', 12, null, false); K.head = K.dyn('flag', 1, null, false); for (let i = 0; i < 12; i++) K.arrow.tint(i, P.coral); K.head.tint(0, P.coral);
      // The hard: a boat shed and a hull on a cradle on the back quays, pontoons with dinghies in front.
      const BT = -2.2; K.pier(-WX - 14, -WZ - 13, -WX - 1.6, -WZ - 1.6, BT, P.under, P.under); K.pier(WX + 1.6, -WZ - 13, WX + 14, -WZ - 1.6, BT, P.under, P.under);
      const sx = -WX - 7.8, sz = -WZ - 8.5;
      K.put('box', [GREEN, P.rail, .5], sx, BT + 2, sz - 2.9, 10, 4, .3); for (const dx of [-4.9, 4.9]) K.put('box', [GREEN, P.rail, .5], sx + dx, BT + 2, sz - .4, .3, 4, 5.2);
      K.roof(sx, BT + 4, sz - .4, 10.6, 6.2, 2.2, [P.coral, P.under, .45]);
      const shed = K.group(sx, BT + 1.15, sz); K.boat(shed, 3.2, 1.2, BLUE, P.rail); for (const dx of [-1.5, 1.5]) K.put('box', P.under, sx + dx, BT + .4, sz, .4, .8, 1.6);
      const hx = WX + 7.8, hz = -WZ - 7.5, hull = K.group(hx, BT + 2.6, hz); hull.rotation.y = .35; K.boat(hull, 4.8, 1.9, GREEN, P.rail);
      K.part(hull, 'box', [P.under, P.ink, .2], 0, -2, 0, 7.5, .3, .25); K.part(hull, 'post', P.rail, .5, 2.6, 0, .1, 5.4, .1);
      for (const dx of [-3, 0, 3]) for (const dz of [-1.5, 1.5]) K.put('box', P.under, hx + dx * .94 + dz * .34 * .3, BT + .55, hz - dx * .34 + dz * .94 * .3, .3, 1.5, .3, .35);
      for (const dx of [-2, 2]) K.put('box', P.mustard, hx + dx, BT + 1.8, hz + 2.2, .12, 3.6, .12); K.put('box', [P.deck[0], P.under, .2], hx, BT + 2.5, hz + 2.2, 5, .12, .6);
      for (let k = 0; k < 4; k++) K.put('cyl', [P.coral, P.mustard, P.rail, BLUE][k], hx - 3 + k * .7, BT + .3, hz + 3.6, .25, .5, .25);
      K.bobs = [];
      for (const s of [-1, 1]) { const g = K.group(s * (WX + 7.5), -7.5, WZ + 6); K.part(g, 'box', [P.deck[1], P.under, .2], 0, 0, 0, 7, .4, 2.6); for (const dx of [-3, 3]) K.part(g, 'cyl', P.ink, dx, -.3, 0, .5, 2.6, .5, 0, Math.PI / 2); const d = K.boat(K.group(s * (WX + 6), -7.6, WZ + 8.2), 1.7, .7, s < 0 ? P.coral : P.mustard, P.rail); K.bobs.push([g, -7.5, s * 2], [d, -7.6, s * 2 + 1]); }
      // Slipways run down into the sea past both side ends; a lifting gantry stands past the far end.
      for (const s of [-1, 1]) { const ang = Math.atan2(7.6, 12); K.put('box', [P.under, P.deck[2], .45], s * (LX + 7.4), -4.75, 0, 12.6, .3, 4.5, 0, 0, -s * ang); for (const dz of [-2.4, 2.4]) K.put('box', [P.under, P.ink, .2], s * (LX + 7.4), -4.5, dz, 12.6, .35, .3, 0, 0, -s * ang); for (let k = 0; k < 7; k++) { const u = (k + .5) / 7 - .5; K.put('box', [P.under, P.ink, .1], s * (LX + 7.4 + u * 12.6 * Math.cos(ang)), -4.55 - u * 12.6 * Math.sin(ang), 0, .25, .3, 4.5, 0, 0, -s * ang); } }
      for (const s of [-1, 1]) { K.put('box', P.mustard, s * 5.4, -1, -LZ - 5, .5, 15, .5, 0, 0, s * .08); } K.put('box', P.mustard, 0, 6.4, -LZ - 5, 12, .6, .6);
      const sling = K.group(0, 1.6, -LZ - 5); K.boat(sling, 2.6, 1, P.coral, P.rail); for (const dx of [-1.6, 1.6]) K.part(sling, 'post', P.ink, dx, 2.4, 0, .03, 4.8, .03);
      K.sling = sling;
      for (let i = 0; i < 12; i++) K.put('cone', [GREEN, P.ink, .15 + rnd() * .2], -40 + rnd() * 80, -6 + rnd() * 2, -50 - rnd() * 6, 2 + rnd(), 6 + rnd() * 4, 2 + rnd());
      shore(K, -56, [GREEN, P.rail, P.mustard, P.coral], 3);
      K.rails([P.under, P.ink, .1], [P.mustard, P.under, .35], 'rope'); K.piles(P.under); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak, a = w.a; K.tick(dt); K.tilt(K.planks, K.F);
      const shiver = a.phase === 'tell' && !calm.matches ? Math.sin(K.t * 45) * .02 : 0;
      K.boom.rotation.y = -(a.ang || 0) + shiver;
      // The tell: arrows on the deck along the arc the boom is about to sweep.
      const show = a.phase === 'tell' || a.phase === 'swing', pulse = calm.matches ? 1 : .75 + .25 * Math.sin(K.t * 14);
      const R0 = w.arena.boom * .65, sweep = (a.to || 0) - (a.from || 0), dirn = Math.sign(sweep);
      for (let i = 0; i < 12; i++) {
        const t = a.from + sweep * (i + .5) / 13, x = Math.cos(t) * R0, z = Math.sin(t) * R0, s = show ? K.sink(x, z) : null;
        if (s == null) K.arrow.off(i); else K.arrow.at(i, x, .05 + s, z, R0 * Math.abs(sweep) / 13 * .82, .05, .34 * pulse, -t - Math.PI / 2);
      }
      { const t = a.from + sweep * 12.6 / 13, x = Math.cos(t) * R0, z = Math.sin(t) * R0, s = show ? K.sink(x, z) : null, tx = -Math.sin(t) * dirn, tz = Math.cos(t) * dirn;
        if (s == null) K.head.off(0); else K.head.at(0, x, .06 + s, z, .75 * pulse, 1.3, .02, Math.atan2(-tx, -tz), -Math.PI / 2); K.head.done(); }
      K.arrow.done();
      K.mastFlag.parent.rotation.y = calm.matches ? 0 : Math.sin(K.t * .7) * .6; K.mastFlag.rotation.x = calm.matches ? 0 : Math.sin(K.t * 6) * .25;
      if (!calm.matches) K.sling.rotation.z = Math.sin(K.t * .8) * .05;
      bob(K, K.bobs);
    },
    event(v, w, e) { if (e.t === 'arena' && e.what === 'swing') v.shake = Math.min(.6, v.shake + .15); }
  };

  // ---------------------------------------------------------------- Fountain Plaza: paving, a basin, jets under grates
  const STONE = [P.rail, P.seaLight, .2], BRONZE = [P.mustard, P.under, .45];
  A.plaza = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), J = w.a.jets, { x: HX, z: HZ } = w.arena.half, rnd = seeded(53);
      const plain = w.mode.id === 'paint'; // coral paving would read as player 1's paint
      K.paint((c) => { const d = plain ? 9 : Math.hypot(c.x, c.z); return d < 4.5 ? [P.coral, P.deck[0], .35] : !plain && (Math.abs(c.x) > HX - 2 || Math.abs(c.z) > HZ - 2) ? [P.coral, P.deck[0], .62] : (c.i + c.k) & 1 ? [P.deck[0], P.seaLight, .5] : [P.deck[0], P.rail, .42]; });
      // The basin: a stone bowl on a stem in a round pool, water spilling over the lip.
      K.put('cyl', [P.rail, P.haze, .4], 0, .42, 0, 2.45, .84, 2.45); K.put('ring', [P.rail, P.deck[0], .2], 0, .84, 0, 2.38, 2.38, 2, 0, Math.PI / 2);
      K.put('cyl', [P.rail, P.haze, .4], 0, 1.35, 0, .42, 1.6, .42); K.put('bowl', [P.rail, P.haze, .3], 0, 2.15, 0, 1.25, .55, 1.25); K.put('cyl', [P.rail, P.haze, .3], 0, 2.6, 0, .18, .9, .18); K.put('ball', P.mustard, 0, 3.1, 0, .26);
      const pool = K.mesh('cyl', P.seaLight, { transparent: true, opacity: .85, roughness: .2 }); pool.position.set(0, .74, 0); pool.scale.set(2.2, .06, 2.2); v.arena.add(pool);
      const bowlW = K.mesh('cyl', P.seaLight, { transparent: true, opacity: .85, roughness: .2 }); bowlW.position.set(0, 2.1, 0); bowlW.scale.set(1.15, .05, 1.15); v.arena.add(bowlW);
      K.shape('curtain', new T.CylinderGeometry(1, 1.45, 1, 28, 1, true), { side: T.DoubleSide });
      K.curtain = K.mesh('curtain', [P.seaLight, P.rail, .4], { transparent: true, opacity: .4, depthWrite: false }); K.curtain.position.set(0, 1.45, 0); K.curtain.scale.set(1.26, 1.3, 1.26); v.arena.add(K.curtain);
      // Jets: a bronze grate in a ring; bubbles and a lifting grate are the tell, then a column and spray.
      const n = J.length;
      K.grate = K.dyn('cyl', n); K.jring = K.dyn('ring', n, null, false); K.bub = K.dyn('ball', n * 5, null, false); K.col = K.dyn('cyl', n, { transparent: true, opacity: .7, depthWrite: false }, false); K.drop = K.dyn('ball', n * 10, null, false);
      for (let i = 0; i < n; i++) { K.grate.tint(i, [P.ink, P.seaLight, .2]); K.jring.tint(i, BRONZE); K.col.tint(i, [P.seaLight, P.rail, .35]); for (let k = 0; k < 5; k++) K.bub.tint(i * 5 + k, [P.seaLight, P.rail, .6]); for (let k = 0; k < 10; k++) K.drop.tint(i * 10 + k, [P.seaLight, P.rail, .45]); }
      K.burst = J.map(() => 9); K.tellC = J.map(() => -1);
      // The promenade behind: cafe umbrellas, lamps, a row of tall painted houses.
      const PT = -2.2; K.pier(-HX - 14, -HZ - 13, HX + 14, -HZ - 2.6, PT, P.rail, P.under);
      K.shape('brolly', painted(new T.ConeGeometry(1, 1, 12), sector(12, P.mustard, P.rail)), { vertexColors: true, flatShading: true });
      K.shape('brolly2', painted(new T.ConeGeometry(1, 1, 12), sector(12, P.coral, P.rail)), { vertexColors: true, flatShading: true });
      for (const [x, k] of [[-31, 0], [-23, 1], [-14, 0], [14, 1], [23, 0], [31, 1]]) { const z = -HZ - 5.4; K.put('post', P.rail, x, PT + 1.3, z, .06, 2.6, .06); K.put(k ? 'brolly2' : 'brolly', null, x, PT + 2.85, z, 1.9, .8, 1.9); K.put('cyl', P.rail, x, PT + .75, z, .55, .06, .55); for (const dx of [-1, 1]) K.put('box', [P.ink, P.sea, .4], x + dx * .95, PT + .4, z, .45, .8, .45); }
      for (let x = -35; x <= 35; x += 7) { K.put('post', P.ink, x, PT + 1.8, -HZ - 3.1, .08, 3.6, .08); K.put('ball', P.rail, x, PT + 3.7, -HZ - 3.1, .3); }
      const fronts = [[P.coral, P.rail, .3], [P.mustard, P.rail, .3], [P.seaLight, P.rail, .25], [BLUE, P.rail, .45], [PINK, P.rail, .3], [GREEN, P.rail, .5]];
      [[-33, 7.5], [-24.5, 8.5], [-16, 10.5], [-7.5, 7.5], [1, 9.5], [9.5, 8], [18, 11], [26.5, 7], [35, 9]].forEach(([x, h], k) => { K.house(x, PT, -HZ - 10.5, 8.2, h, 4.4, fronts[k % 6], [P.coral, P.under, .4], [P.ink, P.sea, .35]); K.put('box', P.rail, x, PT + 3.2, -HZ - 7.9, 4, .14, .9); K.put('box', P.rail, x, PT + 3.7, -HZ - 7.5, 4, .5, .06); });
      // Side terraces: clipped trees, benches, planters.
      K.pier(-HX - 15, -HZ, -HX - 2.6, HZ, PT, P.rail, P.under); K.pier(HX + 2.6, -HZ, HX + 15, HZ, PT, P.rail, P.under);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const x = s * (HX + 6.5 + (k % 2) * 4), z = -10 + k * 6.6; K.put('post', P.under, x, PT + 1.2, z, .14, 2.4, .14); K.put('ball', [GREEN, P.mustard, .1 + rnd() * .15], x, PT + 3, z, 1.5, 1.4, 1.5);
        K.put('box', [P.rail, P.haze, .3], x - s * 3, PT + .4, z + 2.5, 1.6, .8, 1.6); for (let f = 0; f < 5; f++) K.put('ball', f % 2 ? PINK : P.mustard, x - s * 3 + (rnd() - .5) * 1.1, PT + .95, z + 2.5 + (rnd() - .5) * 1.1, .26);
        K.put('box', [P.under, P.deck[0], .4], x + s * 2.6, PT + .55, z, .7, .12, 2.4); K.put('box', [P.under, P.deck[0], .4], x + s * 2.95, PT + .9, z, .12, .7, 2.4);
      }
      K.bobs = [];
      for (const [x, z, hull, k] of [[-18, HZ + 7, P.rail, 0], [3, HZ + 10, PINK, 1], [21, HZ + 6, P.rail, 2]]) { const g = K.boat(K.group(x, -7.6, z), 1.8, .8, hull, P.coral); K.part(g, 'post', P.rail, .2, 1.9, 0, .06, 3.8, .06); K.part(g, 'flag', P.rail, .95, 2.2, 0, 1.1, 2.8, .03, 0, 0, Math.PI / 2 * 0); K.bobs.push([g, -7.6, k * 2]); }
      shore(K, -58, [P.coral, P.mustard, P.rail, P.seaLight, PINK], 29);
      for (let k = 0; k < 30; k++) { const x = -70 + k * 4.8, row = k % 3; K.put('box', fronts[k % 6], x, -5 + row * 2.2, -66 - row * 3, 3.6, 3 + (k % 2), 2.4); K.roof(x, -3.5 + row * 2.2 + (k % 2) * .5 + 1, -66 - row * 3, 3.9, 2.7, 1, [P.coral, P.under, .35]); }
      K.rails([P.rail, P.haze, .45], [P.rail, P.haze, .3], 'stone'); K.piles(P.under); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak, J = w.a.jets; K.tick(dt);
      J.forEach((j, i) => {
        const s = K.sink(j.x, j.z); K.burst[i] += dt;
        if (s == null) { K.grate.off(i); K.jring.off(i); K.col.off(i); for (let k = 0; k < 5; k++) K.bub.off(i * 5 + k); for (let k = 0; k < 10; k++) K.drop.off(i * 10 + k); return; }
        const tell = j.state === 'tell' ? 1 - j.t / 1.4 : 0, lift = tell ? .08 + tell * .22 + (calm.matches ? 0 : Math.sin(K.t * 50 + i) * .04 * tell) : 0;
        K.grate.at(i, j.x, .03 + s + lift, j.z, .9, .08, .9);
        K.jring.at(i, j.x, .03 + s, j.z, 1.25, 1.25, 1.6, 0, Math.PI / 2);
        const want = tell ? (calm.matches || tell < .55 || Math.floor(K.t * 9) % 2 ? 2 : 1) : 0;
        if (K.tellC[i] !== want) { K.tellC[i] = want; K.jring.tint(i, want === 2 ? P.coral : want === 1 ? P.rail : BRONZE); }
        for (let k = 0; k < 5; k++) { if (!tell) { K.bub.off(i * 5 + k); continue; } const ph = (K.t * 2.4 + k * .37) % 1, a = k / 5 * TAU; K.bub.at(i * 5 + k, j.x + Math.cos(a) * .45, s + .1 + ph * (.4 + tell * .9), j.z + Math.sin(a) * .45, (.1 + tell * .12) * (1 - ph * .5)); }
        const b = K.burst[i];
        if (b < .9) { const hgt = 6 * Math.sin(Math.PI * Math.min(1, b / .9)); K.col.at(i, j.x, s + hgt / 2, j.z, .55, Math.max(.01, hgt), .55); }
        else K.col.off(i);
        for (let k = 0; k < 10; k++) { if (b > 1.3) { K.drop.off(i * 10 + k); continue; } const a = k / 10 * TAU + i, sp = 2.2 + (k % 3), y = 5 * b - 9 * b * b + 4.5 * Math.min(1, b * 3); if (y < 0) { K.drop.off(i * 10 + k); continue; } K.drop.at(i * 10 + k, j.x + Math.cos(a) * sp * b, s + y, j.z + Math.sin(a) * sp * b, .16); }
      });
      K.grate.done(); K.jring.done(); K.bub.done(); K.col.done(); K.drop.done();
      if (!calm.matches) { const p = 1 + Math.sin(K.t * 3) * .015; K.curtain.scale.set(1.26 * p, 1.3, 1.26 * p); }
      bob(K, K.bobs);
    },
    event(v, w, e) { if (e.t === 'arena' && e.what === 'jet') w.a.jets.forEach((j, i) => { if (j.x === e.x && j.z === e.z) v.ak.burst[i] = 0; }); }
  };

  // ---------------------------------------------------------------- Sawmill: pine boards, walled in, on a timber dock
  const BARK = [P.under, P.ink, .15], CUT = [P.deck[2], P.rail, .45], PINE = [P.deck[0], P.mustard, .35];
  A.sawmill = {
    ownWalls: true,
    build(v, w) {
      const K = v.ak = kit(v, w), { x: HX, z: HZ } = w.arena.half, rnd = seeded(67), open = !w.walls.some(s => s.mouth != null);
      // A felled trunk with pale cut ends, lying along x (or along z).
      const log = (x, y, z, r, len, alongZ) => { const ry = 0, rx = alongZ ? Math.PI / 2 : 0, rz = alongZ ? 0 : Math.PI / 2; K.put('cyl', BARK, x, y, z, r, len, r, ry, rx, rz); K.put('cyl', CUT, x, y, z, r * .84, len + .06, r * .84, ry, rx, rz); };
      const pile = (x, y, z, r, len, n, alongZ) => { for (let row = 0; row < n; row++) for (let k = 0; k < n - row; k++) { const o = (k - (n - row - 1) / 2) * r * 2.04; log(x + (alongZ ? o : 0), y + r + row * r * 1.75, z + (alongZ ? 0 : o), r, len, alongZ); } };
      const planks = (x, y, z, wd, d, n) => { for (let h = 0; h < n; h++) for (let k = 0; k < 4; k++) K.put('box', [P.deck[(h + k) % 3], P.rail, .3], x, y + .14 + h * .3, z + (k - 1.5) * d / 4, wd, .22, d / 4 - .08); };
      K.paint((c, b, i) => [plank(i, b), P.mustard, .26]);
      // Grooves in the floor: a dark channel between two steel strips, laid in short lengths.
      const gr = [], strip = [];
      for (const l of w.arena.lanes) {
        const dx = l.x2 - l.x1, dz = l.z2 - l.z1, L = Math.hypot(dx, dz), n = Math.round(L / 1.5), ry = -Math.atan2(dz, dx), nx = -dz / L, nz = dx / L;
        for (let k = 0; k < n; k++) { const u = (k + .5) / n, x = l.x1 + dx * u, z = l.z1 + dz * u; gr.push({ x, y: .012, z, sx: L / n + .02, sy: .03, sz: .3, ry, c: [P.ink, P.sea, .15] }); for (const s of [-1, 1]) strip.push({ x: x + nx * s * .24, y: .014, z: z + nz * s * .24, sx: L / n + .02, sy: .05, sz: .12, ry, c: [P.rail, P.deck[0], .4] }); }
      }
      K.onDeck('box', gr, null).castShadow = false; K.onDeck('box', strip, null).castShadow = false;
      // The wall: green boards under a cream cap, standing on a dock that runs all the way round.
      const seen = new Set();
      for (const s of w.walls) if (s.kind === 'rail') {
        const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), x = (s.x1 + s.x2) / 2, z = (s.z1 + s.z2) / 2;
        K.put('box', [GREEN, P.rail, .12], x, .42, z, L + .1, .84, .34, ry); K.put('box', P.rail, x, .9, z, L + .24, .14, .54, ry);
        for (const [px, pz] of [[s.x1, s.z1], [s.x2, s.z2]]) { const key = Math.round(px * 4) + ',' + Math.round(pz * 4); if (seen.has(key)) continue; seen.add(key); K.put('post', P.rail, px, .5, pz, .24, 1.04, .24); }
      }
      const DK = 1.7, side = (x0, x1, z0, z1, alongX) => { const n = Math.max(1, Math.round((alongX ? x1 - x0 : z1 - z0) / 1.1)); for (let k = 0; k < n; k++) K.put('box', [P.deck[k % 3], P.under, .3], alongX ? x0 + (k + .5) * (x1 - x0) / n : (x0 + x1) / 2, -.24, alongX ? (z0 + z1) / 2 : z0 + (k + .5) * (z1 - z0) / n, alongX ? (x1 - x0) / n - .06 : x1 - x0, .36, alongX ? z1 - z0 : (z1 - z0) / n - .06); };
      for (const e of [-1, 1]) {
        side(-HX - DK, HX + DK, e < 0 ? -HZ - DK : HZ, e < 0 ? -HZ : HZ + DK, true);
        for (const f of open ? [-1, 1] : [0]) { const a = f ? 4.6 * f : -HZ, b = f ? HZ * f : HZ; side(e < 0 ? -HX - DK : HX, e < 0 ? -HX : HX + DK, Math.min(a, b), Math.max(a, b), false); } // left open behind a goal: a car can drive out there
        for (const f of [-1, 1]) K.put('box', [P.deck[1], P.under, .3], e * (HX - 1), -.26, f * (HZ - 1), 2, .34, 2); // the corners outside the curve
      }
      // Blade slots: a coral housing on the outside, and shutters that lift when a blade is due.
      K.slots = w.arena.lanes.flatMap(l => [[l.x1, l.z1], [l.x2, l.z2]]).map(([x, z]) => { const flat = Math.abs(z) > HZ - 1, ox = flat ? 0 : Math.sign(x), oz = flat ? Math.sign(z) : 0; return { x, z, ox, oz, ry: flat ? 0 : Math.PI / 2, up: 0 }; });
      for (const s of K.slots) {
        K.put('box', P.coral, s.x + s.ox * .85, .46, s.z + s.oz * .85, 2.7, 1.1, 1.25, s.ry); K.put('box', P.mustard, s.x + s.ox * .85, 1.05, s.z + s.oz * .85, 2.9, .12, 1.4, s.ry);
        K.put('box', P.ink, s.x - s.ox * .02, .4, s.z - s.oz * .02, 2.3, .8, .42, s.ry);
        for (const e of [-1, 1]) K.put('box', P.mustard, s.x + (s.oz ? e * 1.25 : 0), .52, s.z + (s.ox ? e * 1.25 : 0), .22, 1.04, .62, s.ry);
      }
      K.shut = K.dyn('box', K.slots.length * 4); for (let i = 0; i < K.slots.length * 4; i++) K.shut.tint(i, i % 2 ? P.rail : P.mustard);
      // Behind: the saw shed with a log riding up the conveyor into it, a crane with a log on its hook, piles and stacked boards.
      const QT = -1.6, BZ = -HZ - 3; K.pier(-HX - 14, BZ - 12, HX + 14, BZ, QT, P.under, P.under);
      K.house(0, QT, BZ - 7, 15, 4.4, 5, [P.coral, P.rail, .15], [GREEN, P.ink, .2], [P.ink, P.sea, .3], 1); K.put('box', P.ink, 0, QT + 1.5, BZ - 4.46, 4.6, 3, .1); K.put('box', P.rail, 0, QT + 3.1, BZ - 4.4, 5.2, .3, .16);
      K.conv = { x0: -19, x1: -8.2, y0: QT + .9, y1: QT + 2.4, z: BZ - 2.6 };
      { const c = K.conv, L = Math.hypot(c.x1 - c.x0, c.y1 - c.y0), a = Math.atan2(c.y1 - c.y0, c.x1 - c.x0); for (const s of [-.8, .8]) K.put('box', P.mustard, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, c.z + s, L, .3, .16, 0, 0, a); for (let k = 0; k < 9; k++) { const u = (k + .5) / 9; K.put('cyl', [P.rail, P.ink, .3], c.x0 + (c.x1 - c.x0) * u, c.y0 + (c.y1 - c.y0) * u, c.z, .16, 1.5, .16, 0, Math.PI / 2); } for (const u of [.1, .5, .9]) for (const s of [-.8, .8]) { const h = c.y0 + (c.y1 - c.y0) * u - QT; K.put('box', P.under, c.x0 + (c.x1 - c.x0) * u, QT + h / 2, c.z + s, .22, h, .22); } }
      K.ride = K.group(0, 0, 0); K.part(K.ride, 'cyl', BARK, 0, 0, 0, .6, 3.4, .6, 0, 0, Math.PI / 2); K.part(K.ride, 'cyl', CUT, 0, 0, 0, .5, 3.46, .5, 0, 0, Math.PI / 2);
      for (const [x, r, n] of [[-28, .62, 4], [13, .6, 4], [31, .62, 4]]) pile(x, QT, BZ - 2.8, r, 5.6, n);
      planks(-24, QT, BZ - 7, 5, 2.4, 7); planks(12.5, QT, BZ - 7.4, 5, 2.4, 6);
      const cx = 21.5, cz = BZ - 4; for (const dx of [-.9, .9]) for (const dz of [-.9, .9]) K.put('box', P.mustard, cx + dx, QT + 4, cz + dz, .2, 8, .2); for (let k = 0; k < 5; k++) K.put('box', P.mustard, cx, QT + .8 + k * 1.7, cz + .9, 2.4, .14, .14, 0, 0, k % 2 ? .6 : -.6);
      K.put('box', P.coral, cx, QT + 8.4, cz, 2.6, 1.4, 2.4);
      const jib = K.jib = K.group(cx, QT + 9.2, cz); K.part(jib, 'box', P.mustard, 2.4, 0, 0, 9, .3, .4); K.part(jib, 'box', P.ink, -2.2, -.1, 0, 1.2, 1, 1); K.part(jib, 'post', P.ink, 5.6, -2, 0, .04, 4, .04); K.part(jib, 'cyl', BARK, 5.6, -4.3, 0, .5, 3.6, .5, 0, 0, Math.PI / 2); K.part(jib, 'cyl', CUT, 5.6, -4.3, 0, .42, 3.66, .42, 0, 0, Math.PI / 2);
      // Side docks: more trunks end on, boards, heaps of sawdust, a few barrels.
      for (const s of [-1, 1]) {
        const a = HX + 4.4, b = HX + 17; K.pier(s < 0 ? -b : a, -HZ + 1, s < 0 ? -a : b, HZ - 1, QT, P.under, P.under);
        pile(s * (HX + 8.2), QT, -7, .66, 5, 4, true); planks(s * (HX + 7.6), QT, -.6, 4.4, 2.6, 5); pile(s * (HX + 8), QT, 6, .6, 5, 3, true);
        for (const [dx, z, r] of [[13, -5, 2], [12.6, 3.4, 1.6]]) { K.put('cone', [P.mustard, P.rail, .4], s * (HX + dx), QT + r * .4, z, r, r * .8, r); }
        for (let k = 0; k < 3; k++) K.put('cyl', [BLUE, P.rail, .15 + k * .1], s * (HX + 5.4), QT + .6, 1.8 + k * 1.15, .48, 1.2, .48);
      }
      // Trunks afloat off the front, waiting their turn; pines on the far shore.
      K.bobs = [];
      for (const [x, z, k] of [[-15, HZ + 5.5, 0], [-11.6, HZ + 7.2, 1], [-1, HZ + 6, 2], [12, HZ + 6.6, 3], [15.4, HZ + 5.2, 4]]) { const g = K.group(x, -7.4, z); K.part(g, 'cyl', BARK, 0, 0, 0, .6, 5, .6, .2 * (k % 3 - 1), 0, Math.PI / 2); K.part(g, 'cyl', CUT, 0, 0, 0, .5, 5.06, .5, .2 * (k % 3 - 1), 0, Math.PI / 2); K.bobs.push([g, -7.4, k * 1.7]); }
      for (let i = 0; i < 26; i++) { const x = -62 + i * 5 + rnd() * 2, z = -54 - rnd() * 7, h = 6 + rnd() * 4; K.put('cone', [GREEN, P.ink, .1 + rnd() * .15], x, -7 + h / 2, z, 2.2 + rnd(), h, 2.2 + rnd()); }
      shore(K, -56, [P.coral, P.rail, P.mustard, GREEN], 13);
      K.piles(P.under); K.flush();
    },
    update(v, w, dt) {
      const K = v.ak; K.tick(dt);
      K.slots.forEach((s, i) => {
        const due = w.props.some(p => p.kind === 'saw' && !p.dead && Math.hypot(p.x - s.x, p.z - s.z) < 3.2); s.up += ((due ? 1 : 0) - s.up) * Math.min(1, dt * 9);
        for (let k = 0; k < 4; k++) { const o = (k - 1.5) * .56, y = .4 + s.up * .68; K.shut.at(i * 4 + k, s.x - s.ox * .26 + (s.oz ? o : 0), y, s.z - s.oz * .26 + (s.ox ? o : 0), .54, .74 * (1 - s.up * .7), .1, s.ry); }
      });
      K.shut.done();
      const c = K.conv, u = calm.matches ? .5 : (K.t * .09) % 1; K.ride.position.set(c.x0 + (c.x1 - c.x0) * u, c.y0 + (c.y1 - c.y0) * u + .76, c.z); K.ride.rotation.z = Math.atan2(c.y1 - c.y0, c.x1 - c.x0);
      K.jib.rotation.y = calm.matches ? -.25 : -.25 + Math.sin(K.t * .25) * .35;
      bob(K, K.bobs);
    }
  };
})();
