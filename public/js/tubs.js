// Bumper cars and drivers ("tub" is only the old internal name). TT.makeTub(seat) -> THREE.Group, front is +x, with userData.update(t, w, dt).
// seat: {id, driver (index into TT.DRIVERS), paint: {a,b,p,f} | null}. TT.tubPreview(canvas, driver, paint) -> {set, stop}.
// Each driver is built from primitives merged into one mesh per material, cached per match: v.load disposes them.
(function () {
  const TT = window.TT, T = window.THREE, PAL = TT.PAL;
  // Colours for tubs and drivers, kept with the rest of the palette.
  const C = PAL.tub = {
    wood: 0xc68f57, woodIn: 0x8f5c34, woodDark: 0x6e4426, iron: 0x3d4b4d, brass: 0xe0a83c, rope: 0xead6a0,
    eye: 0xfffcf2, pupil: 0x10201f, black: 0x1d2a2a, white: 0xfbf8ee, cord: 0xe4572e, steam: 0xffffff,
    rubber: 0x2c3638, floor: 0x46545a, pad: 0x9b2d3a, padDark: 0x74202b, chrome: 0xc9d6d8, lamp: 0xfff1b8, spark: 0xffe27a,
    crab: 0xe2553b, crabDark: 0xa8321f, china: 0xf6f3ea, chinaBlue: 0x2a7de1,
    turtle: 0x5f8f43, turtleLight: 0x8cb85c, turtleDark: 0x3f6530, turtleSkin: 0xb5cf8e, scarfA: 0xf2b632, scarfB: 0xe4572e,
    puffer: 0xf2c94c, pufferBelly: 0xfdf3d2, pufferSpot: 0x9b6a2e, pufferFin: 0xf29b38, lips: 0xe86fa4,
    pelican: 0xfbf8ee, pelicanGrey: 0xa9bcbf, pelicanDark: 0x3f4f52, beak: 0xf39a2b, pouch: 0xf7c46a, fish: 0x5bb8d6,
    cuttleFin: 0xf3d9c8, cuttleEye: 0xf2d16b,
    walrus: 0xb7806a, walrusMuzzle: 0xd9a58a, walrusDark: 0x6f4536, tusk: 0xfdf5dc, whisker: 0xf4ead2,
    skip: 0x8e8a4f, skipBelly: 0xd9d2a0, skipSpot: 0x7cc7e3, skipFin: 0x6c8a5a, hat: 0xf2b632,
    otter: 0x7b4b2a, otterDark: 0x5a341c, otterCream: 0xf1dcb6, clam: 0xf4c7a4, clamRib: 0xd99a78, pebble: 0x8d9a98
  };
  const CUTTLE = [0xf0c2a2, 0xe4572e, 0x173a40]; // calm, quick, boosting
  const OPT = { brass: { metalness: .4, roughness: .35 }, iron: { metalness: .3, roughness: .55 }, china: { roughness: .3 }, chinaBlue: { roughness: .3 }, eye: { roughness: .2 }, pupil: { roughness: .2 }, tusk: { roughness: .35 }, steam: { transparent: true, opacity: .8 },
    rubber: { roughness: .85 }, chrome: { metalness: .55, roughness: .25 }, lamp: { roughness: .15, emissive: new T.Color(0x6b5a20) }, pad: { roughness: .45 }, spark: { emissive: new T.Color(0xffc93c), side: T.DoubleSide } };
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
  const gameKit = () => (K && K.alive ? K : (K = newKit()));

  // ---------- geometry ----------
  const sph = (r, w = 16, h = 12, ts, tl) => new T.SphereGeometry(r, w, h, 0, Math.PI * 2, ts || 0, tl || Math.PI);
  const cyl = (rt, rb, h, s = 12, open, ts, tl) => new T.CylinderGeometry(rt, rb, h, s, 1, !!open, ts || 0, tl || Math.PI * 2);
  const cone = (r, h, s = 10) => new T.ConeGeometry(r, h, s);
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
      eye(x, y, z, r, look) { api.add('eye', sph(r, 12, 10), [x, y, z]); api.add('pupil', sph(r * .55, 10, 8), [x + r * .62 * (look ? look[0] : 1), y + r * .05, z + r * .62 * (look ? look[1] : 0)]); return api; },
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
  const qDir = (x, y, z) => new T.Quaternion().setFromUnitVectors(UP, new T.Vector3(x, y, z).normalize());

  // ---------- paint ----------
  function paintOf(seat) {
    const p = seat.paint, id = seat.id || 0;
    if (!p) { const a = PAL.seats[id % 8]; return { a: hex(a), b: hex(a === PAL.rail || a === 0xf2b632 ? PAL.ink : PAL.rail), p: 0, f: 1 }; }
    const col = i => hex(TT.COLORS[((i | 0) % TT.COLORS.length + TT.COLORS.length) % TT.COLORS.length]);
    return { a: col(p.a), b: col(p.b == null ? 6 : p.b), p: (p.p | 0) % TT.PATTERNS.length, f: (p.f == null ? 1 : p.f | 0) % TT.FLAGS.length };
  }
  // Metal-flake shell. The picture wraps once round the car: u 0 is the nose, .5 the tail; v runs from skirt to deck.
  function shellTexture(kit, P) {
    const key = P.a + P.b + P.p; if (kit.tex[key]) return kit.tex[key];
    const W = 1024, H = 160, N = 16, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), sw = W / N;
    x.fillStyle = P.a; x.fillRect(0, 0, W, H); x.fillStyle = P.b;
    if (P.p === 1) for (let i = 0; i < N; i += 2) x.fillRect(i * sw, 0, sw, H);
    if (P.p === 2) { x.fillRect(0, H * .12, W, H * .16); x.fillRect(0, H * .4, W, H * .1); }
    if (P.p === 3) for (let i = 0; i < N; i++) { x.beginPath(); x.arc((i + .5) * sw, 0, sw * .5, 0, Math.PI); x.fill(); }
    if (P.p === 4) for (let i = 0; i < N * 2; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) x.fillRect(i * sw / 2, j * H / 5, sw / 2, H / 5);
    if (P.p === 5) for (let i = 0; i < N; i++) { x.beginPath(); x.arc((i + .5) * sw, H * (i % 2 ? .18 : .5), sw * .24, 0, Math.PI * 2); x.fill(); }
    let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < .6 ? 'rgba(255,255,255,.34)' : 'rgba(0,0,0,.14)'; x.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); } // flake
    const t = kit.tex[key] = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = T.RepeatWrapping; return t;
  }

  // ---------- the bumper car ----------
  // Seen from above the car is a rounded square: longer than it is wide, matching the collision shape in sim.js once the bumper is on.
  const LONG = 1.43;
  const plan = (a, r) => { const c = Math.cos(a), s = Math.sin(a), k = r / Math.pow(Math.pow(Math.abs(c), 2.7) + Math.pow(Math.abs(s), 2.7), 1 / 2.7); return [c * k * LONG, s * k * .97]; };
  function loft(rings, seg = 48) { // rings: [y, radius, squareness 0..1]
    const pos = [], uv = [], idx = [], top = rings[rings.length - 1][0], low = rings[0][0];
    rings.forEach(([y, r, sq]) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, [px, pz] = plan(a, r), q = sq == null ? 1 : sq; pos.push(px * q + Math.cos(a) * r * LONG * (1 - q), y, pz * q + Math.sin(a) * r * (1 - q)); uv.push(i / seg, (y - low) / (top - low || 1)); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  class Ring extends T.Curve { constructor(r, y) { super(); this.r = r; this.y = y; } getPoint(t) { const [x, z] = plan(t * Math.PI * 2, this.r); return new T.Vector3(x, this.y, z); } }
  const hoop = (r, y, thick, sides) => new T.TubeGeometry(new Ring(r, y), 56, thick, sides || 10, true);
  function carBody(p) {
    p.add('shell', loft([[.14, .7], [.3, .78], [.56, .82], [.74, .8], [.86, .74, .8], [.88, .68, .3]]));      // skirt up to the cockpit lip
    p.add('floor', loft([[.86, .66, .2], [.2, .56, 0], [.18, .001, 0]]));                                 // inside
    p.add('chrome', hoop(.815, .66, .022, 6));                                                          // trim line
    p.add('shell', sph(.42, 20, 10, 0, Math.PI / 2), [.86, .78, 0], null, [.88, .5, 1.3]); p.add('shell', sph(.42, 20, 10, 0, Math.PI / 2), [-.9, .78, 0], null, [.72, .36, 1.3]); // bonnet and boot               // bonnet
    p.add('pb', box(.3, .03, .1), [1.0, .965, 0], [0, 0, -.4]);                                        // bonnet stripe: marks the front
    for (const s of [-1, 1]) { p.add('chrome', cyl(.125, .1, .14, 16), [1.14, .84, s * .36], [0, 0, -Math.PI / 2]); p.add('lamp', sph(.105, 14, 10), [1.2, .84, s * .36], null, [.6, 1, 1]); }
    // padded seat back wrapped round the driver
    p.add('pad', cyl(.7, .64, .42, 24, true, Math.PI * 1.17, Math.PI * .66), [0, 1.0, 0]); p.add('padDark', new T.CylinderGeometry(.62, .58, .42, 24, 1, true, Math.PI * .17, Math.PI * .66).scale(-1, 1, 1), [0, 1.0, 0]);
    p.add('pb', tor(.665, .06, 8, 24, Math.PI * .66), [0, 1.21, 0], [Math.PI / 2, 0, Math.PI * .67]);
    // power pole and its contact shoe
    p.add('chrome', cyl(.028, .034, 1.5, 8), [-1.0, 1.5, 0]); p.add('rubber', cyl(.075, .09, .16, 10), [-1.0, .92, 0]); p.add('brass', box(.26, .05, .12), [-1.0, 2.26, 0]);
    return p;
  }
  function bumperParts(p) { p.add('rubber', hoop(.835, .42, .135, 12)); p.add('pb', hoop(.955, .42, .032, 6)); return p; }
  function wheelParts(p) {
    p.add('rubber', tor(.19, .035, 8, 22), null, [0, Math.PI / 2, 0]);
    for (let i = 0; i < 3; i++) p.add('chrome', cyl(.018, .018, .18, 6).translate(0, .09, 0), null, [i * Math.PI * 2 / 3 + Math.PI, 0, 0]);
    p.add('pb', sph(.06, 10, 8)); return p;
  }
  function sparkParts(p) { for (let i = 0; i < 7; i++) { const a = i * 2.4, l = .22 + (i % 3) * .1; p.add('spark', shape([[0, -.022], [l, 0], [0, .022]]), null, [a, a * 1.7, i]); } return p; }

  // ---------- flags: built on a pivot at the pole top ----------
  const FLAGS = [null,
    p => p.add('fa', shape([[0, 0], [0, .38], [-.72, .19]]), [0, -.4, 0]).add('fb', shape([[0, .06], [0, .32], [-.24, .19]]), [-.001, -.4, .002]),
    p => { for (let i = 0; i < 3; i++) p.add(i % 2 ? 'fb' : 'fa', cyl(.15 - i * .03, .12 - i * .03, .2, 12, true), [-.12 - i * .2, -.16, 0], [0, 0, Math.PI / 2]); p.add('iron', tor(.15, .015, 5, 16), [0, -.16, 0], [0, Math.PI / 2, 0]); return p; },
    p => p.add('fb', shape([[0, -.13], [-.22, -.18], [-.48, -.1], [-.58, 0], [-.48, .1], [-.22, .18], [0, .13]]), [-.08, -.25, 0]).add('fa', shape([[0, 0], [-.22, .17], [-.17, 0], [-.22, -.17]]), [-.62, -.25, .002]).add('eye', sph(.04, 8, 6), [-.16, -.22, 0]).add('iron', cyl(.008, .008, .1, 4), [-.04, -.25, 0], [0, 0, Math.PI / 2]),
    p => { for (let i = 0; i < 4; i++) p.add(i % 2 ? 'fb' : 'fa', shape([[0, 0], [.3, .02], [.06, .26]]), null, [0, Math.PI / 2, i * Math.PI / 2]); return p.add('brass', sph(.045, 8, 6)); },
    p => { p.add('woodDark', cyl(.02, .02, .4, 6), [-.2, 0, 0], [0, 0, Math.PI / 2]); p.add('black', cyl(.025, .025, .22, 5), [-.38, -.12, 0]); p.add('fa', sph(.17, 14, 10), [-.38, -.38, 0], null, [1, 1.25, 1]);
      for (let i = -1; i <= 1; i++) p.add('fb', tor(.17 * Math.cos(i * .55), .014, 5, 20), [-.38, -.38 + i * .11, 0], [Math.PI / 2, 0, 0]); p.add('black', cyl(.08, .08, .05, 10), [-.38, -.6, 0]); return p; }
  ];

  // ---------- the eight drivers ----------
  // Each returns rig {head, anim(u, rig, dt)}; parts go in rig.root (the leaning body) or rig.head (turns to look).
  const DRIVERS = {
    pinch(kit, rig, over) { // hermit crab, teapot shell
      put(kit, 'pinch', () => {
        const p = parts(), tilt = [0, 0, .4], pot = [[0, 0], [.34, .02], [.5, .16], [.55, .36], [.48, .56], [.3, .68], [0, .7]];
        p.add('china', new T.LatheGeometry(pot.map(([x, y]) => new T.Vector2(x, y)), 22), [-.2, .5, 0], tilt);
        p.add('chinaBlue', tor(.54, .04, 6, 30), [-.3, .85, 0], [Math.PI / 2, .4, 0]);
        p.add('chinaBlue', tor(.4, .035, 6, 30), [-.4, 1.08, 0], [Math.PI / 2, .4, 0]);
        p.add('china', cyl(.27, .3, .08, 18), [-.47, 1.18, 0], tilt); p.add('chinaBlue', sph(.08, 10, 8), [-.5, 1.27, 0]);
        p.add('china', cyl(.05, .1, .6, 10), [-.62, .62, 0], [0, 0, 2.1]); p.add('china', tor(.2, .05, 6, 14, Math.PI * 1.3), [-.18, .9, .5], [0, 0, -.5]);
        p.add('crab', sph(.27, 14, 10), [.32, .74, 0], null, [1, .72, 1.15]);
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.add('crab', cyl(.035, .03, .42, 6), [.2 + i * .14, .82, s * .4], [s * 1.1, 0, -.2 + i * .2]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.42, .86, 0]);
      put(kit, 'pinchH', () => parts().add('crab', cyl(.03, .035, .28, 6), [0, .13, .1], [.25, 0, 0]).add('crab', cyl(.03, .035, .28, 6), [0, .13, -.1], [-.25, 0, 0]).eye(.0, .3, .14, .085).eye(0, .3, -.14, .085), H, over);
      rig.claws = [-1, 1].map(s => {
        const arm = grp(rig.root, [.36, .86, s * .4], [s * -.5, 0, .4]);
        put(kit, 'pinchArm', () => parts().add('crab', cyl(.06, .07, .42, 8), [0, .2, 0]).add('crab', sph(.2, 14, 10), [0, .5, 0], null, [1.1, 1.25, .8]).add('crabDark', cone(.07, .2, 8), [.08, .73, 0], [0, 0, -.25]), arm, over);
        const pin = grp(arm, [-.05, .55, 0]); put(kit, 'pinchPin', () => parts().add('crabDark', cone(.06, .3, 8), [0, .15, 0]), pin, over);
        return { arm, pin, s };
      });
      rig.anim = (u, r) => {
        const open = .25 + .5 * u.hit + .3 * u.cheer, wave = Math.sin(u.time * 3) * .08;
        for (const c of r.claws) { c.arm.rotation.x = c.s * (-.5 - .5 * u.cheer - .9 * u.fall) + c.s * wave; c.arm.rotation.z = .4 - .6 * u.cheer + .3 * u.hit * Math.sin(u.time * 30); c.pin.rotation.z = open + Math.max(0, Math.sin(u.time * 9 + c.s)) * .25 * u.hit; }
      };
    },
    moss(kit, rig, over) { // sleepy sea turtle in a knitted scarf
      put(kit, 'moss', () => {
        const p = parts();
        p.add('turtle', sph(.58, 18, 12), [-.14, .72, 0], null, [1.12, .64, 1]);
        p.add('turtleDark', tor(.58, .07, 6, 28), [-.14, .72, 0], [Math.PI / 2, 0, 0], [1.12, 1, 1]);
        p.add('turtleLight', sph(.2, 12, 8), [-.14, 1.08, 0], null, [1, .35, 1]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .5; p.add('turtleLight', sph(.14, 10, 8), [-.14 + Math.cos(a) * .4, .98, Math.sin(a) * .34], [Math.sin(a) * .5, 0, -Math.cos(a) * .5], [1, .35, 1]); }
        for (const s of [-1, 1]) p.add('turtleSkin', sph(.16, 10, 8), [.4, .82, s * .44], [0, s * .5, 0], [1.4, .38, .7]);
        p.add('turtleSkin', cyl(.11, .13, .36, 10), [.4, .9, 0], [0, 0, -.7]);
        p.add('scarfA', tor(.15, .06, 6, 16), [.43, .93, 0], [0, Math.PI / 2, -.7]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.56, 1.05, 0]);
      put(kit, 'mossH', () => {
        const p = parts().add('turtleSkin', sph(.21, 14, 10), null, null, [1.28, .95, 1]).eye(.16, .06, .1, .06).eye(.16, .06, -.1, .06);
        p.add('black', tor(.06, .012, 4, 10, Math.PI), [.26, -.06, 0], [0, Math.PI / 2, Math.PI]);
        return p;
      }, H, over);
      rig.lids = [-1, 1].map(s => { const l = grp(H, [.16, .06, s * .1]); put(kit, 'mossLid', () => parts().add('turtleSkin', sph(.068, 12, 6, 0, Math.PI / 2)), l, over, false); return l; });
      // scarf tail: four knitted links that trail and flap
      let at = grp(rig.root, [.3, 1.0, .06], [0, .25, 0]); rig.scarf = [];
      for (let i = 0; i < 4; i++) { const seg = grp(at, i ? [-.21, 0, 0] : null); put(kit, 'mossScarf', () => parts().add('scarfA', box(.11, .04, .13), [-.055, 0, 0]).add('scarfB', box(.11, .04, .13), [-.165, 0, 0]), seg, over); rig.scarf.push(seg); at = seg; }
      rig.anim = (u, r) => {
        const open = Math.max(u.hit, u.fall, u.boost * .6); for (const l of r.lids) l.rotation.z = .35 + open * 1.1;
        r.head.position.y = 1.05 + Math.sin(u.time * 1.3) * .025 - .05 * (1 - open);
        r.scarf.forEach((s, i) => { s.rotation.z = .18 + Math.sin(u.time * (4 + u.speed * .4) - i * 1.1) * (.12 + u.speed * .012); s.rotation.y = Math.sin(u.time * 2.3 - i) * .15 - u.om * .05; });
      };
    },
    dottie(kit, rig, over) { // pufferfish who inflates when hit
      const B = rig.head = grp(rig.root, [0, .98, 0]);
      put(kit, 'dottie', () => {
        const p = parts().add('puffer', sph(.47, 20, 14)).add('pufferBelly', sph(.43, 18, 12), [.07, -.1, 0], null, [1, .9, .98]);
        for (let i = 0; i < 9; i++) { const a = i * 2.4, y = .2 + (i % 3) * .1; p.add('pufferSpot', sph(.06, 8, 6), [Math.cos(a) * .36 - .05, y + .1, Math.sin(a) * .3], null, [1, .4, 1]); }
        const N = 34; for (let i = 0; i < N; i++) { // spikes spread evenly over the top and sides
          const y = 1 - (i + .5) / N * 1.5, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = [Math.cos(a) * rr, y, Math.sin(a) * rr];
          if (d[0] > .55 && d[1] < .4) continue; // keep the face clear
          p.add('pufferSpot', cone(.04, .16, 6), [d[0] * .5, d[1] * .5, d[2] * .5], qDir(d[0], d[1], d[2]));
        }
        p.eye(.33, .14, .2, .13, [.6, .5]).eye(.33, .14, -.2, .13, [.6, -.5]);
        p.add('lips', tor(.06, .03, 6, 12), [.47, -.07, 0], [0, Math.PI / 2, 0]);
        p.add('pufferFin', cone(.2, .3, 4), [-.55, 0, 0], [0, 0, Math.PI / 2], [1, 1, .25]);
        for (const s of [-1, 1]) p.add('pufferFin', sph(.12, 8, 6), [.1, -.05, s * .47], [0, 0, .4], [1.2, .7, .2]);
        return p;
      }, B, over);
      rig.anim = (u, r) => {
        u.puff = Math.max(u.puff * Math.exp(-u.dt * 1.4), u.hit > .9 ? 1 : 0, u.fall);
        const s = 1 + .45 * u.puff + Math.sin(u.time * 3) * .02; r.head.scale.set(s, s, s);
        r.head.position.y = .98 + .14 * u.puff;
      };
      rig.lookRoot = true;
    },
    reggie(kit, rig, over) { // pelican with a full beak
      put(kit, 'reggie', () => {
        const p = parts().add('pelican', sph(.42, 16, 12), [-.14, .82, 0], null, [1.25, .95, 1]);
        for (const s of [-1, 1]) { p.add('pelicanGrey', sph(.28, 12, 8), [-.22, .92, s * .36], [s * -.3, 0, .2], [1.3, .45, .4]); p.add('pelicanDark', sph(.16, 10, 8), [-.52, .98, s * .34], [0, 0, .3], [1.3, .35, .3]); }
        p.add('pelican', cyl(.09, .12, .62, 10), [.1, 1.22, 0], [0, 0, .12]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.08, 1.56, 0]);
      put(kit, 'reggieH', () => {
        const p = parts().add('pelican', sph(.17, 14, 10)).add('pelicanGrey', sph(.08, 8, 6), [-.1, .14, 0], null, [1.5, .6, .6]).eye(.06, .05, .12, .05).eye(.06, .05, -.12, .05);
        p.add('beak', box(.9, .05, .15), [.55, -.04, 0], [0, 0, -.12]); p.add('beak', sph(.05, 8, 6), [1.0, -.1, 0]);
        return p;
      }, H, over);
      rig.pouch = grp(H, [.5, -.13, 0], [0, 0, -.12]);
      put(kit, 'reggiePouch', () => parts().add('pouch', sph(.2, 14, 10), null, null, [2.0, 1, .85]).add('fish', cone(.08, .16, 4), [.12, .1, .16], [Math.PI / 2, 0, .4], [1, 1, .3]), rig.pouch, over);
      rig.anim = (u, r) => {
        const w = 1 + Math.sin(u.time * 7) * .04 * (1 + u.speed * .1) + .25 * u.hit;
        r.pouch.scale.set(1 / Math.sqrt(w), w, 1); r.head.rotation.z = -.1 * u.hit + .15 * u.cheer + Math.sin(u.time * 1.7) * .04 - .5 * u.fall;
      };
    },
    inka(kit, rig, over) { // cuttlefish, skin pattern runs with speed
      const tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 32); x.fillStyle = 'rgba(40,20,30,.55)'; for (let i = 0; i < 8; i++) { x.beginPath(); x.ellipse(i * 16 + 8, 16, 3.5, 13, .4, 0, Math.PI * 2); x.fill(); } const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 1); return t; })();
      const skin = rig.skin = TT.mat(CUTTLE[0], { map: tex, roughness: .5 }); over = Object.assign({ cuttle: skin }, over);
      rig.cols = CUTTLE.map(TT.col);
      put(kit, 'inka', () => {
        const p = parts().add('cuttle', sph(.4, 18, 12), [-.12, 1.0, 0], [0, 0, .18], [1.55, .72, 1.05]);
        p.add('cuttleFin', tor(.41, .05, 6, 30), [-.12, .98, 0], [Math.PI / 2, -.18, 0], [1.55, 1.06, 1]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.48, 1.0, 0]);
      put(kit, 'inkaH', () => {
        const p = parts().add('cuttle', sph(.25, 14, 10), null, null, [.9, .85, 1]);
        for (const s of [-1, 1]) { p.add('cuttleEye', sph(.13, 12, 8), [.04, .1, s * .21]); p.add('pupil', box(.04, .06, .14), [.15, .1, s * .22], [0, 0, .5]); p.add('pupil', box(.04, .06, .14), [.15, .1, s * .22], [0, 0, -.5]); }
        return p;
      }, H, over);
      rig.arms = grp(H, [.2, -.08, 0]);
      put(kit, 'inkaArms', () => { const p = parts(); for (let i = 0; i < 8; i++) { const a = (i / 7 - .5) * 1.6; p.add('cuttle', cone(.045, i === 2 || i === 5 ? .55 : .38, 6), [.15, -.1, Math.sin(a) * .16], qDir(.9, -.7, Math.sin(a) * .6)); } return p; }, rig.arms, over);
      rig.anim = (u, r) => {
        const k = Math.min(1, u.speed / 18), c = r.skin.color; c.copy(r.cols[0]).lerp(r.cols[1], k); if (u.boost > .05) c.lerp(r.cols[2], u.boost * .8); if (u.hit > 0) c.lerp(r.cols[2], u.hit * .6);
        r.skin.map.offset.x -= u.dt * (.15 + u.speed * .12); r.arms.rotation.y = Math.sin(u.time * 4) * .15; r.arms.rotation.z = Math.sin(u.time * 3) * .1 - .2 * u.boost;
      };
    },
    barnaby(kit, rig, over) { // walrus with a brass whistle
      put(kit, 'barnaby', () => {
        const p = parts().add('walrus', sph(.6, 18, 14), [-.08, .84, 0], null, [1.05, .9, 1.05]);
        for (const s of [-1, 1]) p.add('walrus', sph(.2, 10, 8), [.34, .78, s * .5], [0, s * .6, 0], [1.4, .4, .7]);
        p.add('cord', tor(.3, .018, 4, 24), [.2, 1.08, 0], [Math.PI / 2, -.5, 0]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.3, 1.26, 0]);
      put(kit, 'barnabyH', () => {
        const p = parts().add('walrus', sph(.33, 16, 12)).eye(.22, .14, .16, .05).eye(.22, .14, -.16, .05);
        for (const s of [-1, 1]) { p.add('walrusMuzzle', sph(.16, 12, 8), [.27, -.08, s * .1]); p.add('tusk', cone(.065, .62, 8), [.34, -.42, s * .11], [0, 0, Math.PI - .3]); for (let i = 0; i < 3; i++) p.add('whisker', cyl(.008, .008, .26, 4), [.38, -.06 + i * .04, s * .2], [s * (1.4 + i * .1), 0, 0]); }
        p.add('walrusDark', sph(.07, 10, 8), [.37, .02, 0], null, [1, .7, 1.3]);
        return p;
      }, H, over);
      rig.whistle = grp(rig.root, [.48, .98, .14]);
      put(kit, 'barnabyW', () => parts().add('brass', cyl(.04, .045, .2, 10), [.06, 0, 0], [0, 0, Math.PI / 2]).add('brass', sph(.065, 10, 8), [-.06, 0, 0]), rig.whistle, over);
      rig.puff = grp(rig.root, [.82, 1.25, .1]); put(kit, 'barnabyP', () => parts().add('steam', sph(.09, 8, 6)).add('steam', sph(.07, 8, 6), [.1, .08, .02]).add('steam', sph(.06, 8, 6), [.04, .16, -.04]), rig.puff, over, false);
      rig.anim = (u, r) => {
        const b = Math.max(u.boost, u.cheer);
        r.whistle.position.set(.48 + .14 * b, .98 + .16 * b, .14 - .06 * b); r.whistle.rotation.z = .4 * b;
        const s = b > .3 ? .6 + .5 * ((u.time * 3) % 1) : 0; r.puff.scale.set(s, s, s); r.puff.position.y = 1.25 + ((u.time * 3) % 1) * .3;
        r.root.scale.y = 1 - .08 * u.hit * Math.sin(u.time * 26);
      };
    },
    skip(kit, rig, over) { // mudskipper in a rain hat
      put(kit, 'skip', () => {
        const p = parts().add('skip', sph(.3, 16, 12), [-.05, .86, 0], [0, 0, .55], [1.7, 1, 1]).add('skipBelly', sph(.27, 14, 10), [.02, .8, 0], [0, 0, .55], [1.6, .85, .9]);
        for (let i = 0; i < 9; i++) p.add('skipSpot', sph(.04, 8, 6), [-.3 + (i % 5) * .11, .78 + (i % 5) * .08 + (i > 4 ? .08 : 0), (i % 2 ? 1 : -1) * (.2 + (i % 3) * .03)], null, [1, 1, .4]);
        for (const s of [-1, 1]) p.add('skipFin', sph(.15, 10, 8), [.32, .8, s * .32], [s * .5, 0, -.3], [1.4, .3, .9]);
        p.add('skipFin', cyl(.32, .32, .03, 16, false, 0, Math.PI), [-.32, .98, 0], [Math.PI / 2, 0, .45]);
        p.add('skipSpot', cyl(.33, .33, .02, 16, true, 0, Math.PI), [-.32, .98, 0], [Math.PI / 2, 0, .45]);
        p.add('skipFin', cone(.18, .28, 4), [-.58, .52, 0], [0, 0, 2.3], [1, 1, .2]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.36, 1.18, 0]);
      put(kit, 'skipH', () => {
        const p = parts().add('skip', sph(.17, 12, 10), null, null, [1.2, .9, 1]);
        for (const s of [-1, 1]) { p.add('skip', sph(.1, 10, 8), [.05, .13, s * .09]); p.eye(.07, .17, s * .09, .085, [.7, s * .4]); }
        p.add('black', tor(.1, .014, 4, 12, Math.PI), [.16, -.04, 0], [Math.PI / 2, 0, Math.PI / 2]);
        return p;
      }, H, over);
      rig.hat = grp(H, [-.06, .24, 0], [0, 0, .12]);
      put(kit, 'skipHat', () => parts().add('hat', sph(.2, 16, 8, 0, Math.PI / 2), null, null, [1, 1.1, 1]).add('hat', cyl(.36, .36, .03, 24), [-.07, 0, 0], null, [1.18, 1, 1]).add('hat', tor(.2, .025, 4, 20), [0, .01, 0], [Math.PI / 2, 0, 0]), rig.hat, over);
      rig.anim = (u, r) => {
        const hop = Math.abs(Math.sin(u.time * (5 + u.speed * .3))) * Math.min(1, u.speed / 8) * .08; r.root.position.y = hop;
        r.hat.rotation.z = .12 + Math.sin(u.time * 9) * .04 * (1 + u.speed * .08) + .3 * u.hit + .5 * u.fall;
      };
    },
    marlow(kit, rig, over) { // sea otter juggling a clam
      put(kit, 'marlow', () => {
        const p = parts().add('otter', cyl(.27, .33, .62, 14), [0, .82, 0]).add('otter', sph(.27, 14, 10), [0, 1.12, 0]).add('otterCream', sph(.25, 14, 10), [.1, .9, 0], null, [.6, 1.15, .9]);
        p.add('otterDark', sph(.16, 10, 8), [-.5, .66, 0], [0, 0, -.5], [2, .45, .8]);
        return p;
      }, rig.root, over);
      const H = rig.head = grp(rig.root, [.04, 1.4, 0]);
      put(kit, 'marlowH', () => {
        const p = parts().add('otter', sph(.25, 16, 12)).add('otterCream', sph(.15, 12, 10), [.16, -.05, 0], null, [1, .8, 1.2]).add('black', sph(.05, 8, 6), [.3, -.01, 0], null, [.8, .7, 1.2]).eye(.17, .08, .1, .05).eye(.17, .08, -.1, .05);
        for (const s of [-1, 1]) { p.add('otterDark', sph(.065, 8, 6), [-.04, .19, s * .17]); for (let i = 0; i < 2; i++) p.add('whisker', cyl(.007, .007, .22, 4), [.26, -.06 + i * .04, s * .14], [s * (1.35 + i * .15), 0, 0]); }
        return p;
      }, H, over);
      rig.arms = [-1, 1].map(s => { const a = grp(rig.root, [.08, 1.08, s * .27]); put(kit, 'marlowArm', () => parts().add('otter', cyl(.06, .07, .34, 8), [0, .17, 0]).add('otterDark', sph(.075, 8, 6), [0, .35, 0]), a, over); return a; });
      rig.clam = grp(rig.root); put(kit, 'marlowClam', () => parts().add('clam', sph(.17, 12, 6, 0, Math.PI / 2), null, null, [1, .5, 1.1]).add('clamRib', sph(.17, 12, 6, 0, Math.PI / 2), [0, -.005, 0], [Math.PI, 0, 0], [1, .5, 1.1]), rig.clam, over);
      rig.pebble = grp(rig.root); put(kit, 'marlowPeb', () => parts().add('pebble', sph(.065, 8, 6), null, null, [1, .8, 1]), rig.pebble, over);
      rig.anim = (u, r) => {
        const ph = u.time * 3.2, hi = 1 + .8 * u.hit + 1.2 * u.fall;
        const toss = (o, k) => { const f = ((ph + k) % 2) / 2, z = (f * 2 - 1) * .3 * (Math.floor((ph + k) / 2) % 2 ? 1 : -1); o.position.set(.18, 1.48 + 4 * f * (1 - f) * .55 * hi, z); o.rotation.set(f * 6, 0, f * 3); };
        toss(r.clam, 0); toss(r.pebble, 1);
        r.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(s * (-.35 - .3 * u.fall), 0, -.5 + Math.sin(ph * Math.PI + i * Math.PI) * .25); });
      };
    }
  };

  // ---------- car + driver ----------
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  TT.makeTub = function (seat, kit) {
    kit = kit || gameKit();
    const P = paintOf(seat), id = seat.id || 0, drv = TT.DRIVERS[((seat.driver | 0) % 8 + 8) % 8] || TT.DRIVERS[0];
    const over = {
      shell: kit.mat('#ffffff', { map: shellTexture(kit, P), roughness: .32, metalness: .12 }),
      pa: kit.mat(P.a), pb: kit.mat(P.b),
      fa: kit.mat(P.a, { side: T.DoubleSide }), fb: kit.mat(P.b, { side: T.DoubleSide })
    };
    const g = new T.Group(), pivot = grp(g);
    put(kit, 'car', () => carBody(parts()), pivot, over);
    const ring = grp(pivot); put(kit, 'bumper', () => bumperParts(parts()), ring, over);
    const spark = grp(pivot, [-1.0, 2.3, 0]); put(kit, 'spark', () => sparkParts(parts()), spark, over, false); spark.visible = false;
    const wheel = grp(pivot, [.5, 1.06, 0], [0, 0, .5]); put(kit, 'wheel', () => wheelParts(parts()), wheel, over);
    let flag = null; if (FLAGS[P.f]) { flag = grp(pivot, [-1.0, 2.0, 0]); put(kit, 'flag' + P.f, () => FLAGS[P.f](parts()), flag, over); }
    const body = grp(pivot); body.scale.setScalar(1.12); const rig = { root: grp(body), head: null, anim: null }; DRIVERS[drv.id](kit, rig, over);
    const u = { time: id * 1.7, dt: 0, om: 0, speed: 0, boost: 0, hit: 0, cheer: 0, fall: 0, puff: 0, look: 0, lastA: null, hitT: null, hits: null, lift: 0 };
    g.userData.driver = drv.id; g.userData.rig = rig; Object.assign(g.userData, { car: pivot, bumper: ring, flag }); // parts the modes about damage bend
    g.userData.update = (t, w, dt) => {
      dt = Math.min(.1, Math.max(0, dt || 0)); u.dt = dt; u.time += dt;
      const k = x => Math.min(1, dt * x);
      const da = u.lastA == null ? 0 : TT.angDiff(u.lastA, t.a); u.lastA = t.a;
      u.om += (Math.max(-6, Math.min(6, dt > 0 ? da / dt : 0)) - u.om) * k(8);
      u.speed += (Math.hypot(t.vx || 0, t.vz || 0) - u.speed) * k(6);
      u.boost += ((t.boosting ? 1 : 0) - u.boost) * k(6);
      u.fall += ((t.state === 'fall' ? 1 : 0) - u.fall) * k(5);
      if (t.lastHitT !== u.hitT) { if (u.hitT != null && t.lastHitT > u.hitT) u.hit = 1; u.hitT = t.lastHitT; }
      if (t.hits !== u.hits) { if (u.hits != null && t.hits > u.hits) u.cheer = 1; u.hits = t.hits; }
      u.hit = Math.max(0, u.hit - dt * 1.5); u.cheer = Math.max(0, u.cheer - dt * 1.1);
      // look at the nearest rival
      let want = 0;
      if (w) { let bd = 1e9, bt = null; for (const o of w.tubs) if (o !== t && o.state === 'drive') { const d = (o.x - t.x) ** 2 + (o.z - t.z) ** 2; if (d < bd) { bd = d; bt = o; } } if (bt && bd < 400) want = -Math.max(-1.1, Math.min(1.1, TT.angDiff(t.a, Math.atan2(bt.z - t.z, bt.x - t.x)))); }
      if (u.fall > .5) want = Math.sin(u.time * 9) * .8;
      u.look += (want - u.look) * k(5);
      const rock = Math.sin(u.time * 28) * u.hit * u.hit;
      u.lift += ((t.fx && t.fx.float ? .35 : 0) - u.lift) * k(4);
      pivot.position.y = Math.sin(u.time * 31) * .006 * Math.min(1, u.speed / 6) + u.lift;
      ring.scale.set(1 - .05 * u.hit * u.hit, 1 + .12 * u.hit * u.hit, 1 - .05 * u.hit * u.hit); // rubber gives on a hit
      spark.visible = u.boost > .25 && (calm.matches || Math.sin(u.time * 47) > -.35); if (!calm.matches) { spark.rotation.set(u.time * 23, u.time * 31, 0); spark.scale.setScalar(.8 + .5 * Math.abs(Math.sin(u.time * 39))); }
      pivot.rotation.x = -u.om * .025 + rock * .12;
      pivot.rotation.z = u.boost * .07 + rock * .06;
      rig.root.rotation.x = Math.max(-.32, Math.min(.32, u.om * .07)) + Math.sin(u.time * 14) * .25 * u.fall;
      rig.root.rotation.z = u.boost * .16 - u.hit * .2;
      const head = rig.lookRoot ? rig.root : rig.head; if (head) head.rotation.y = u.look * (rig.lookRoot ? .6 : 1);
      wheel.rotation.x = -u.om * .35;
      if (flag) { flag.rotation.y = Math.sin(u.time * (5 + u.speed * .4)) * (.12 + .02 * Math.min(10, u.speed)) + u.om * .08; if (P.f === 4) flag.rotation.x += dt * (3 + u.speed * .9); if (P.f === 2) flag.rotation.z = -.5 * (1 - Math.min(1, u.speed / 10)); if (P.f === 5) flag.rotation.x = Math.sin(u.time * 2.4) * .15 - u.om * .06; }
      if (rig.anim) rig.anim(u, rig, dt);
    };
    return g;
  };

  // Building a graphics program freezes the page, and three.js throws one away as soon as nothing on screen uses it. Kept, the next screen
  // that needs it opens at once: while the page is frozen, button presses are lost.
  TT.keepPrograms = r => { for (const p of r.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } };

  // ---------- menu turntable ----------
  let shared = null; // one renderer draws every turntable in turn: a renderer each took most of a second to open eight cards
  TT.tubPreview = function (canvas, driver, paint) {
    if (!shared) { shared = new T.WebGLRenderer({ antialias: true, alpha: true }); shared.outputEncoding = T.sRGBEncoding; shared.setClearColor(0, 0); shared.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); }
    const r = shared, pen = canvas.getContext('2d');
    const s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 50); cam.position.set(4.6, 3.6, 4.6); cam.lookAt(0, 1.0, 0);
    s.add(new T.HemisphereLight(0xe8fbff, 0x8a6a4a, .85)); const sun = new T.DirectionalLight(PAL.sun, 1.1); sun.position.set(-3, 6, 4); s.add(sun);
    const spin = new T.Group(); s.add(spin);
    let kit = newKit(), tub = null, raf = 0, last = 0, W = 0, H = 0, live = true;
    const fake = { id: 0, x: 0, z: 0, vx: 0, vz: 0, a: 0, state: 'drive', boosting: false, lastHitT: 0, hits: 0, fx: {} };
    const free = () => { spin.traverse(o => { if (o.geometry) o.geometry.dispose(); }); while (spin.children.length) spin.remove(spin.children[0]); Object.values(kit.mats).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); for (const k in kit.tex) kit.tex[k].dispose(); };
    const api = {
      set(d, p) { free(); kit = newKit(); tub = TT.makeTub({ id: 0, driver: d | 0, paint: p || null }, kit); spin.add(tub); fake.hits = 0; },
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
