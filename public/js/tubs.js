// Street cars ("tub" is only the old internal name). TT.makeTub(seat) -> THREE.Group, front is +x, with userData.update(t, w, dt).
// seat: {id, driver (index into TT.DRIVERS: which car), paint: {a,b,p,f} | null}. TT.tubPreview(canvas, driver, paint) -> {set, stop}.
// Every car is described by a few curves (BODY below), skinned here and merged into one mesh per material, cached per match: v.load disposes them. No real car is modelled.
(function () {
  const TT = window.TT, T = window.THREE, PAL = TT.PAL, PI = Math.PI;
  const C = PAL.tub = { glass: 0x101d24, trim: 0x14191b, rubber: 0x101314, rim: 0xd5dcdd, chrome: 0xc9d6d8, lamp: 0xfff3d2, tail: 0xff2a1c, amber: 0xffa21f, flame: 0x7fd8ff, under: 0x0b0e0f };
  const OPT = { glass: { metalness: .5, roughness: .1 }, trim: { roughness: .5 }, rubber: { roughness: .9 }, rim: { metalness: .5, roughness: .25 }, chrome: { metalness: .6, roughness: .2 }, lamp: { roughness: .2, emissive: new T.Color(.95, .86, .62) }, amber: { emissive: new T.Color(.7, .28, .02) }, under: { roughness: 1 } };
  const hex = n => '#' + (typeof n === 'number' ? n.toString(16).padStart(6, '0') : String(n).replace('#', ''));

  // ---------- a kit: shared geometries, materials and textures for one renderer's batch ----------
  let K = null;
  function newKit() {
    const kit = { geo: {}, mats: {}, tex: {}, alive: true };
    kit.mat = (key, extra) => {
      const id = key + (extra ? JSON.stringify(Object.keys(extra).map(k => extra[k] && extra[k].uuid || k + extra[k])) : '');
      let m = kit.mats[id]; if (m) return m;
      const c = key[0] === '#' ? key : C[key];
      m = kit.mats[id] = TT.mat(c == null ? 0xff00ff : c, Object.assign({}, OPT[key], extra));
      m.addEventListener('dispose', () => { kit.alive = false; }); // v.load threw the batch away
      return m;
    };
    return kit;
  }
  TT.tubKit = () => { const k = newKit(); k.lamps = car => { const B = BODY[car], n = B.top[B.top.length - 1][0] - .15; return [n, curve(B.top)(n + .05) - .03, curve(B.wide)(n + .05) * .74]; }; return k; }; // a kit for a scene of one's own, and where a car's headlights sit
  const gameKit = () => (K && K.alive ? K : (K = newKit()));

  // ---------- geometry ----------
  const sph = (r, w = 16, h = 12, ts, tl) => new T.SphereGeometry(r, w, h, 0, Math.PI * 2, ts || 0, tl || Math.PI);
  const cyl = (rt, rb, h, s = 12, open, ts, tl) => new T.CylinderGeometry(rt, rb, h, s, 1, !!open, ts || 0, tl || Math.PI * 2);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const tor = (R, r, rs = 8, ts = 24, arc) => new T.TorusGeometry(R, r, rs, ts, arc || Math.PI * 2);
  const shape = pts => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new T.ShapeGeometry(s); };
  const Q = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function mtx(p, r, s) {
    if (r && r.isQuaternion) Q.copy(r); else Q.setFromEuler(E.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0));
    if (typeof s === 'number') S3.set(s, s, s); else if (s) S3.set(s[0], s[1], s[2]); else S3.set(1, 1, 1);
    return new T.Matrix4().compose(P3.set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0), Q, S3);
  }
  function merge(list) {
    const qs = list.map(([g, m]) => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.applyMatrix4(m); return q; });
    let n = 0; qs.forEach(q => n += q.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
    for (const q of qs) { const c = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); if (q.attributes.uv) uv.set(q.attributes.uv.array, o * 2); o += c; q.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.computeBoundingSphere(); return g;
  }
  // Parts: add(material, geometry, pos, rot, scale) ... then put(kit, cacheKey, parent, materialOverrides)
  function parts() {
    const m = {};
    const api = {
      add(mat, g, p, r, s) { (m[mat] || (m[mat] = [])).push([g, mtx(p, r, s)]); return api; },
      m
    };
    return api;
  }
  function put(kit, key, make, parent, over, shadow) {
    let set = kit.geo[key];
    if (!set) { set = kit.geo[key] = {}; const p = make(); for (const k in p.m) set[k] = merge(p.m[k]); }
    for (const k in set) { const mesh = new T.Mesh(set[k], (over && over[k]) || kit.mat(k)); mesh.castShadow = shadow !== false; mesh.receiveShadow = true; parent.add(mesh); }
    return parent;
  }
  const grp = (parent, p, r) => { const g = new T.Group(); if (p) g.position.set(p[0], p[1], p[2]); if (r) g.rotation.set(r[0], r[1], r[2]); parent.add(g); return g; };

  // ---------- paint ----------
  function paintOf(seat) {
    const p = seat.paint, id = seat.id || 0;
    if (!p) { const a = PAL.seats[id % 8]; return { a: hex(a), b: hex(a === PAL.rail || a === 0xf2b632 ? PAL.ink : PAL.rail), p: 0, f: 1 }; }
    const col = i => hex(TT.COLORS[((i | 0) % TT.COLORS.length + TT.COLORS.length) % TT.COLORS.length]);
    return { a: col(p.a), b: col(p.b == null ? 6 : p.b), p: (p.p | 0) % TT.PATTERNS.length, f: (p.f == null ? 1 : p.f | 0) % TT.FLAGS.length };
  }
  // The paint job is one picture laid over the car from above: left is the tail, right the nose.
  const LX = 1.52, LZ = .96;
  function shellTexture(kit, P) {
    const key = P.a + P.b + P.p; if (kit.tex[key]) return kit.tex[key];
    const W = 768, H = 484, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), M = H / 2, path = l => { x.beginPath(); l.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * W, b * H)); x.closePath(); x.fill(); };
    x.fillStyle = P.a; x.fillRect(0, 0, W, H); x.fillStyle = P.b;
    if (P.p === 1) { x.fillRect(0, M - 62, W, 46); x.fillRect(0, M + 16, W, 46); }
    if (P.p === 2) path([[0, 0], [.6, 0], [.4, 1], [0, 1]]);
    if (P.p === 3) for (const s of [1, -1]) { x.save(); x.translate(W, M); x.scale(-1, s); x.beginPath(); x.moveTo(0, 0); for (const [a, b, d] of [[330, 18, 40], [250, 74, 92], [390, 118, 142], [280, 178, 190], [400, 214, 244]]) { x.quadraticCurveTo(a * .5, b - 16, a, b); x.quadraticCurveTo(a * .45, b + 14, a * .36, d); } x.lineTo(0, 260); x.closePath(); x.fill(); x.restore(); }
    if (P.p === 4) for (let i = 0; i < 10; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) x.fillRect(i * 40, j * H / 12, 40, H / 12 + 1);
    if (P.p === 5) for (const s of [0, 1]) { const y = v => s ? 1 - v : v; path([[.98, y(.2)], [.62, y(.06)], [.66, y(.17)], [.3, y(.04)], [.36, y(.19)], [.04, y(.1)], [.44, y(.32)], [.41, y(.21)], [.75, y(.31)], [.71, y(.2)]]); }
    let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { x.fillStyle = rnd() < .6 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.1)'; x.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); } // flake
    const t = kit.tex[key] = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  // ---------- the cars ----------
  // top: height of the bonnet, sides and boot along the car; wide: half width; roof: the cabin's height; cab: its half width at the foot; slim: how much it narrows going up; hat: where the painted roof starts and ends.
  // hips: how far the wings swell over the wheels; axle: where the wheels are; extra(p): scoops, racks and the like.
  const BODY = {
    // a wedge with a long sloping back
    kitsune: { top: [[-1.42, .5], [-1.2, .6], [-.6, .62], [.3, .56], [.9, .46], [1.42, .28]], wide: [[-1.42, .74], [-1.1, .86], [.9, .84], [1.2, .78], [1.42, .56]], roof: [[-1.2, .6], [-.7, .86], [-.25, .98], [.05, .96], [.62, .5]], cab: .68, slim: .72, hat: [-.42, .06], hips: .07, axle: [-.86, .84], extra: p => { for (const s of [-1, 1]) p.add('shell', box(.3, .06, .3), [.98, .47, s * .5], [0, 0, -.28]); } },
    // a tall little van
    bento: { top: [[-1.36, .72], [-1, .76], [.8, .74], [1.1, .62], [1.36, .5]], wide: [[-1.36, .78], [-1.1, .82], [1, .82], [1.36, .72]], roof: [[-1.34, .74], [-1.24, 1.3], [-1, 1.36], [.5, 1.34], [.72, 1.26], [1.06, .66]], cab: .78, slim: .88, hat: [-1.2, .6], hips: .03, axle: [-.88, .9], extra: p => { for (const z of [-.46, .46]) p.add('trim', box(1.4, .05, .05), [-.3, 1.44, z]); for (const x of [-.9, -.3, .3]) p.add('trim', box(.05, .05, .98), [x, 1.44, 0]); } },
    // a round hatchback
    onigiri: { top: [[-1.3, .6], [-1, .72], [0, .7], [.7, .62], [1.1, .5], [1.34, .34]], wide: [[-1.3, .68], [-1, .84], [.8, .84], [1.12, .76], [1.34, .54]], roof: [[-1.24, .62], [-1.02, 1.02], [-.6, 1.2], [-.1, 1.2], [.28, 1.06], [.74, .6]], cab: .72, slim: .72, hat: [-.86, .14], hips: .08, axle: [-.8, .8], extra: p => p.add('trim', box(.34, .07, .4), [.86, .6, 0], [0, 0, -.22]) },
    // a long bonnet with a blower through it
    ronin: { top: [[-1.46, .54], [-1.3, .66], [-.8, .68], [0, .64], [1, .62], [1.36, .54], [1.46, .42]], wide: [[-1.46, .78], [-1.1, .88], [1, .84], [1.46, .76]], roof: [[-1.22, .66], [-.84, .94], [-.6, 1.02], [-.24, 1], [.14, .64]], cab: .7, slim: .74, hat: [-.72, -.24], hips: .06, axle: [-.9, .92], extra: p => { p.add('trim', box(.46, .16, .34), [.7, .72, 0]); p.add('chrome', box(.34, .12, .28), [.7, .84, 0]); for (const z of [-.08, .08]) p.add('trim', cyl(.055, .055, .1, 10), [.76, .93, z]); } },
    // a square saloon, low and wide
    tanuki: { top: [[-1.44, .56], [-1.34, .68], [-.7, .7], [.5, .66], [1.2, .6], [1.44, .44]], wide: [[-1.44, .78], [-1.2, .88], [1.1, .87], [1.44, .74]], roof: [[-1.02, .68], [-.72, 1.02], [-.5, 1.1], [.06, 1.1], [.24, 1.04], [.62, .66]], cab: .74, slim: .8, hat: [-.66, .16], hips: .05, axle: [-.88, .88], extra: p => { for (const z of [-.3, 0, .3]) p.add('trim', box(.3, .02, .1), [.84, .652, z], [0, 0, -.09]); } },
    // engine in the middle, cabin far forward
    raijin: { top: [[-1.44, .56], [-1.2, .66], [-.6, .66], [.2, .54], [.8, .42], [1.44, .22]], wide: [[-1.44, .8], [-1, .9], [-.1, .8], [.8, .84], [1.2, .76], [1.44, .5]], roof: [[-1.04, .66], [-.5, .84], [0, .92], [.24, .88], [.82, .44]], cab: .64, slim: .66, hat: [-.22, .2], hips: .1, axle: [-.84, .86], extra: p => { for (let i = 0; i < 4; i++) p.add('trim', box(.06, .03, .7 - i * .08), [-.62 - i * .15, .81 - i * .045, 0], [0, 0, .3]); for (const s of [-1, 1]) p.add('trim', box(.34, .16, .05), [-.42, .5, s * .82], [0, s * .16, 0]); } },
    // no roof at all: seats, a hoop and a screen
    wasabi: { top: [[-1.34, .44], [-1.14, .58], [-.4, .62], [.3, .6], [.9, .5], [1.34, .3]], wide: [[-1.34, .66], [-1, .84], [.8, .82], [1.14, .74], [1.34, .52]], open: true, hips: .09, axle: [-.82, .84], extra: p => { p.add('under', box(.98, .06, 1.02), [-.26, .625, 0]); for (const s of [-1, 1]) { p.add('pb', box(.4, .1, .36), [-.2, .66, s * .26]); p.add('pb', box(.14, .34, .36), [-.46, .78, s * .26], [0, 0, .22]); p.add('chrome', tor(.17, .03, 6, 16, PI), [-.66, .74, s * .26], [0, PI / 2, 0]); } p.add('glass', box(.04, .28, 1.12), [.26, .74, 0], [0, 0, .6]); p.add('trim', tor(.11, .022, 6, 14), [.04, .8, -.26], [0, PI / 2, 0]); } },
    // an estate with a long roof
    yokai: { top: [[-1.46, .62], [-1.3, .7], [.4, .68], [1.1, .6], [1.46, .42]], wide: [[-1.46, .76], [-1.2, .86], [1.1, .85], [1.46, .7]], roof: [[-1.4, .7], [-1.2, 1.02], [-1, 1.08], [.1, 1.08], [.28, 1.02], [.68, .66]], cab: .73, slim: .78, hat: [-1.14, .18], hips: .06, axle: [-.88, .88], extra: p => p.add('trim', box(.5, .12, .74), [-.5, 1.17, 0]).add('pb', box(.42, .04, .64), [-.5, 1.25, 0]) }
  };
  // A smooth curve through a few points.
  const curve = pts => x => { const n = pts.length; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const [x0, a] = pts[i], [x1, b] = pts[i + 1], u = (x - x0) / (x1 - x0), sl = k => (k <= 0 || k >= n - 1 ? (k <= 0 ? (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) : (pts[n - 1][1] - pts[n - 2][1]) / (pts[n - 1][0] - pts[n - 2][0])) : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0])) * (x1 - x0), u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + sl(i) * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + sl(i + 1) * (u3 - u2); };
  // A skin over ribs: at(x) -> list of [y, z] across the car, the same number each time. Ends are closed.
  function skin(xs, at) {
    const pos = [], uv = [], idx = [], rows = xs.map(x => at(x)), n = rows[0].length, push = (x, y, z) => { pos.push(x, y, z); uv.push((x + LX) / (2 * LX), (z + LZ) / (2 * LZ)); };
    rows.forEach((r, i) => r.forEach(([y, z]) => push(xs[i], y, z))); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    for (const [i, turn] of [[0, 1], [xs.length - 1, 0]]) { const o = pos.length / 3, r = rows[i]; push(xs[i], r.reduce((s, q) => s + q[0], 0) / n, 0); r.forEach(([y, z]) => push(xs[i], y, z)); for (let j = 0; j < n - 1; j++) turn ? idx.push(o, o + j + 1, o + j + 2) : idx.push(o, o + j + 2, o + j + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (.5 - .5 * Math.cos(PI * i / n)) * .6 + (b - a) * i / n * .4); // closer together at the ends, where it curves most
  const RIM = .29, half = l => [...l, ...l.slice(0, -1).reverse().map(([y, z]) => [y, -z])];
  function carBody(p, B) {
    const top = curve(B.top), wide = curve(B.wide), x0 = B.top[0][0], x1 = B.top[B.top.length - 1][0], swell = x => B.axle.reduce((s, a) => s + Math.exp(-Math.pow((x - a) / .3, 2)), 0), low = .17;
    p.add('shell', skin(span(x0, x1, 40), x => { const t = top(x), w = wide(x), s = swell(x) * B.hips, end = Math.min(1, Math.min(x - x0, x1 - x) / .16 + .72); return half([[low, w * .9 * end], [low + .07, (w + s * .6) * end], [low + (t - low) * .5, (w + s) * end], [t - .1, (w * .985 + s * .8) * end], [t - .03, w * .93 * end + s * .4], [t + s * .35, w * .84], [t + .012, w * .5], [t + .02, 0]]); }));
    p.add('under', box(x1 - x0 - .3, .12, 1.3), [(x0 + x1) / 2, .2, 0]);
    // wheel arches, and the back wheels, which never turn
    for (const a of B.axle) for (const s of [-1, 1]) { const w = wide(a) + B.hips; p.add('under', cyl(RIM + .065, RIM + .065, .1, 24), [a, RIM + .01, s * (w - .035)], [PI / 2, 0, 0]); }
    for (const s of [-1, 1]) wheelParts(p, B.axle[0], RIM, s * (wide(B.axle[0]) + B.hips - .03), s);
    if (!B.open) {
      const roof = curve(B.roof), r0 = B.roof[0][0], r1 = B.roof[B.roof.length - 1][0], rib = (x, k, up) => { const y = roof(x), b = Math.min(top(x) - .03, y - .01), h = y - b, tw = B.cab * (1 - (1 - B.slim) * Math.min(1, h / .3)); return half([[b, B.cab * k], [b + h * .55, (B.cab + tw) / 2 * k], [y - .035 * Math.min(1, h * 5), tw * k], [y, tw * .86 * k], [y + .02 + up, 0]]); };
      p.add('glass', skin(span(r0, r1, 26), x => rib(x, 1, 0)));
      const [h0, h1] = B.hat; p.add('shell', skin(span(h0, h1, 10), x => { const y = roof(x), tw = B.cab * B.slim; return half([[y - .05, tw * 1.035], [y + .012, tw * .9], [y + .034, 0]]); }));
      for (const s of [-1, 1]) { const m = (h0 + h1) / 2, y = roof(m), b = top(m); p.add('shell', box(.06, Math.hypot(y - b, B.cab * (1 - B.slim)) + .03, .035), [m, (y + b) / 2 - .02, s * (B.cab * (1 + B.slim) / 2 + .012)], [-s * Math.atan2(B.cab * (1 - B.slim), y - b), 0, 0]); } // the post between the doors
      for (const s of [-1, 1]) p.add('shell', sph(.075, 10, 8), [r1 - .2, top(r1) + .11, s * (wide(r1) * .98)], null, [.8, .8, 1.3]); // mirrors
    }
    // lights: seen from above they say which way a car points
    const nose = x1 - .1, tail = x0 + .035; for (const s of [-1, 1]) { p.add('lamp', sph(.1, 12, 8), [nose - .05, top(nose) - .03, s * wide(nose) * .74], null, [1.15, .62, 1.7]); p.add('amber', sph(.045, 8, 6), [nose - .1, top(nose) - .08, s * wide(nose) * .99], null, [1.3, .7, .6]); p.add('chrome', cyl(.06, .06, .14, 12), [x0 - .02, .24, s * .42], [0, 0, PI / 2]); }
    p.add('trim', box(.1, .1, wide(x1) * 1.3), [x1 - .04, .3, 0]); p.add('chrome', box(.02, .07, .3), [x0 - .015, .4, 0]); // grille, plate
    if (B.extra) B.extra(p); return p;
  }
  function tailParts(p, B) { const x = B.top[0][0], y = curve(B.top)(x + .06) - .05, w = curve(B.wide)(x + .06); for (const s of [-1, 1]) p.add('tail', box(.09, .1, w * .5), [x + .02, y, s * w * .64]); return p; }
  // the front and back bumpers come loose together when a car is badly hurt
  function bumperParts(p, B) { const x0 = B.top[0][0], x1 = B.top[B.top.length - 1][0], w0 = curve(B.wide)(x0 + .05), w1 = curve(B.wide)(x1 - .05); p.add('trim', box(.16, .07, w1 * 2.06), [x1 - .02, .17, 0]); p.add('pb', box(.05, .035, w1 * 2.1), [x1 + .06, .15, 0]); p.add('trim', box(.14, .13, w0 * 1.96), [x0 - .01, .21, 0]); for (const s of [-1, 1]) p.add('pb', box(1.05, .06, .05), [0, .17, s * (curve(B.wide)(0) + .015)]); return p; }
  function wheelParts(p, x, y, z, s) {
    p.add('rubber', cyl(RIM, RIM, .2, 24), [x, y, z], [PI / 2, 0, 0]); p.add('rim', cyl(RIM * .7, RIM * .62, .02, 20), [x, y, z + s * .1], [s * PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++) { const a = i * PI * .4; p.add('trim', box(RIM * .3, .012, .07), [x + Math.cos(a) * RIM * .44, y + Math.sin(a) * RIM * .44, z + s * .112], [PI / 2, 0, 0]); } return p;
  }
  // ---------- wings: stand on the boot, x0 is the tail, y its height ----------
  const posts = (p, x, y, h, z) => { for (const s of [-1, 1]) p.add('trim', box(.1, h, .04), [x, y + h / 2, s * z]); return p; };
  const WINGS = [null,
    (p, x, y) => p.add('pb', box(.24, .05, 1.3), [x + .1, y + .05, 0], [0, 0, -.3]),
    (p, x, y) => posts(p, x + .2, y - .04, .2, .42).add('pb', box(.24, .04, 1.36), [x + .16, y + .17, 0], [0, 0, -.14]),
    (p, x, y) => { posts(p, x + .16, y - .04, .42, .44).add('pb', box(.36, .04, 1.72), [x + .06, y + .4, 0], [0, 0, -.16]); for (const s of [-1, 1]) p.add('pa', box(.42, .2, .035), [x + .06, y + .38, s * .87]); return p; },
    (p, x, y) => { posts(p, x + .16, y - .04, .42, .5); for (const [h, w] of [[.2, 1.44], [.42, 1.64]]) p.add('pb', box(.26, .04, w), [x + .08, y + h, 0], [0, 0, -.14]); for (const s of [-1, 1]) p.add('pa', box(.3, .34, .03), [x + .08, y + .3, s * .83]); return p; },
    (p, x, y, top) => { p.add('trim', box(.12, .06, 1.02), [top[0], top[1] + .05, 0]); for (let i = 0; i < 4; i++) p.add('lamp', sph(.085, 10, 8), [top[0] + .05, top[1] + .13, (i - 1.5) * .26], null, [.7, 1, 1]); return p; }
  ];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  TT.makeStreet = function (seat, kit) {
    kit = kit || gameKit();
    const P = paintOf(seat), id = seat.id || 0, car = TT.DRIVERS[((seat.driver | 0) % 8 + 8) % 8].id, B = BODY[car], x0 = B.top[0][0], own = new T.MeshBasicMaterial({ color: TT.col(C.tail) }), fire = new T.MeshBasicMaterial({ color: TT.col(C.flame), transparent: true, opacity: .9, depthWrite: false });
    const over = { shell: kit.mat('#ffffff', { map: shellTexture(kit, P), roughness: .22, metalness: .1 }), pa: kit.mat(P.a, { roughness: .3 }), pb: kit.mat(P.b, { roughness: .3 }), tail: own, flame: fire };
    const g = new T.Group(), pivot = grp(g); put(kit, 'car' + car, () => carBody(parts(), B), pivot, over); put(kit, 'tail' + car, () => tailParts(parts(), B), pivot, over, false);
    const ring = grp(pivot); put(kit, 'bumper' + car, () => bumperParts(parts(), B), ring, over);
    const steer = [-1, 1].map(s => { const w = grp(pivot, [B.axle[1], 0, s * (curve(B.wide)(B.axle[1]) + B.hips - .03)]); put(kit, 'wheel' + s, () => wheelParts(parts(), 0, RIM, 0, s), w, over); return w; });
    const jets = grp(pivot, [x0 - .1, .24, 0]); put(kit, 'jets', () => { const p = parts(); for (const s of [-1, 1]) p.add('flame', new T.ConeGeometry(.085, .7, 10).translate(0, .35, 0), [0, 0, s * .42], [0, 0, PI / 2]); return p; }, jets, over, false); jets.visible = false;
    let wing = null; if (WINGS[P.f]) { wing = grp(pivot); put(kit, 'wing' + P.f + car, () => { const r = B.roof ? [(B.hat[0] + B.hat[1]) / 2, curve(B.roof)((B.hat[0] + B.hat[1]) / 2)] : [-.66, .84]; return WINGS[P.f](parts(), x0, curve(B.top)(x0 + .2), r); }, wing, over); }
    const u = { time: id * 1.7, om: 0, speed: 0, boost: 0, hit: 0, fall: 0, roll: 0, wheel: 0, lastA: null, hitT: null, lift: 0 }, red = TT.col(C.tail), dim = red.clone().multiplyScalar(.45), hot = [TT.col(0x7fd8ff), TT.col(0xffb02e), TT.col(0xff4fa0)];
    Object.assign(g.userData, { driver: car, car: pivot, bumper: ring, flag: wing }); // parts the modes about damage bend
    g.userData.update = (t, w, dt) => {
      dt = Math.min(.1, Math.max(0, dt || 0)); u.time += dt; const k = x => Math.min(1, dt * x), da = u.lastA == null ? 0 : TT.angDiff(u.lastA, t.a); u.lastA = t.a;
      u.om += (Math.max(-6, Math.min(6, dt > 0 ? da / dt : 0)) - u.om) * k(8); const v = Math.hypot(t.vx || 0, t.vz || 0), push = (v - u.speed); u.speed += push * k(6);
      const go = t.turbo > 0 || t.boosting; u.boost += ((go ? 1 : 0) - u.boost) * k(go ? 14 : 8); u.fall += ((t.state === 'fall' ? 1 : 0) - u.fall) * k(5);
      if (t.lastHitT !== u.hitT) { if (u.hitT != null && t.lastHitT > u.hitT) u.hit = 1; u.hitT = t.lastHitT; } u.hit = Math.max(0, u.hit - dt * 1.8);
      const rock = Math.sin(u.time * 28) * u.hit * u.hit; u.lift += ((t.fx && t.fx.float ? .35 : 0) - u.lift) * k(4);
      // the body leans out of a turn, squats when it pulls and dips when it stops; in a slide the front wheels point back down the road
      const lean = t.drift ? t.lean || 0 : 0; u.roll += ((u.om * .03 + lean * .13) - u.roll) * k(9); u.wheel += (Math.max(-.62, Math.min(.62, lean ? lean * .8 : -u.om * .16)) - u.wheel) * k(12);
      pivot.rotation.x = -u.roll + rock * .12; pivot.rotation.z = u.boost * .06 - Math.max(-.05, Math.min(.05, push * .004)) + rock * .05; pivot.position.y = Math.sin(u.time * 31) * .005 * Math.min(1, u.speed / 6) + u.lift + Math.abs(pivot.rotation.x) * .3;
      for (const s of steer) s.rotation.y = u.wheel; if (wing && wing.visible) wing.position.y = Math.sin(u.time * 37) * .004 * Math.min(1, u.speed / 9);
      own.color.copy(dim).lerp(red, t.drift || push < -1.2 ? 1 : .35).multiplyScalar(t.drift ? 1.5 : 1);
      jets.visible = u.boost > .1; if (jets.visible) { fire.color.copy(hot[t.turbo > 0 ? (t.turbo > .45 ? 2 : 1) : 0]); const f = calm.matches ? 1 : .75 + .35 * Math.abs(Math.sin(u.time * 53)); jets.scale.set(u.boost * f * (t.turbo > 0 ? 1.7 : 1), 1, 1); }
    };
    return g;
  };
  // The one entry point: which builder runs depends on the match's ride, so a kit and its materials always come from the same file.
  TT.makeTub = (seat, kit) => (TT.ride === 'bumper' ? TT.makeBumper(seat, kit) : TT.makeStreet(seat, kit));

  // Building a graphics program freezes the page, and three.js throws one away as soon as nothing on screen uses it. Kept, the next screen
  // that needs it opens at once: while the page is frozen, button presses are lost.
  TT.keepPrograms = r => { for (const p of r.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } };

  // ---------- menu turntable ----------
  let shared = null; // one renderer draws every turntable in turn: a renderer each took most of a second to open eight cards
  TT.tubPreview = function (canvas, driver, paint) {
    if (!shared) { shared = new T.WebGLRenderer({ antialias: true, alpha: true }); shared.outputEncoding = T.sRGBEncoding; shared.setClearColor(0, 0); shared.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); }
    const r = shared, pen = canvas.getContext('2d');
    const s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 50); // framed inside set(), per ride
    s.add(new T.HemisphereLight(0xe8fbff, 0x8a6a4a, .85)); const sun = new T.DirectionalLight(PAL.sun, 1.1); sun.position.set(-3, 6, 4); s.add(sun);
    const spin = new T.Group(); s.add(spin);
    let kit = newKit(), tub = null, raf = 0, last = 0, W = 0, H = 0, live = true;
    const fake = { id: 0, x: 0, z: 0, vx: 0, vz: 0, a: 0, state: 'drive', boosting: false, lastHitT: 0, hits: 0, fx: {} };
    const free = () => { spin.traverse(o => { if (o.geometry) o.geometry.dispose(); }); while (spin.children.length) spin.remove(spin.children[0]); Object.values(kit.mats).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); for (const k in kit.tex) kit.tex[k].dispose(); };
    const api = {
      // Each ride is drawn from further back or nearer down, since the two bodies are not the same height.
      set(d, p) {
        free(); const bumper = TT.ride === 'bumper'; kit = bumper ? TT.bumperKit() : newKit();
        cam.position.set(...(bumper ? [4.6, 3.6, 4.6] : [4.4, 3.1, 4.4])); cam.lookAt(...(bumper ? [0, 1, 0] : [0, .42, 0]));
        tub = TT.makeTub({ id: 0, driver: d | 0, paint: p || null }, kit); spin.add(tub); fake.hits = 0;
      },
      stop() { if (!live) return; live = false; cancelAnimationFrame(raf); free(); }
    };
    api.set(driver, paint);
    const frame = now => {
      if (!live) return; if (!canvas.isConnected) { api.stop(); return; } raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; if (w !== W || h !== H) { W = w; H = h; canvas.width = Math.round(w * r.getPixelRatio()); canvas.height = Math.round(h * r.getPixelRatio()); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
      spin.rotation.y += dt * .7; if (((now / 1000) % 6) < dt) fake.hits++; // a little cheer every few turns
      tub.userData.update(fake, null, dt); const z = r.getSize(new T.Vector2()); if (z.x !== w || z.y !== h) r.setSize(w, h, false);
      r.render(s, cam); TT.keepPrograms(r); pen.clearRect(0, 0, canvas.width, canvas.height); pen.drawImage(r.domElement, 0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(frame);
    return api;
  };
})();
