// Item views. TT.itemIcon(id) -> inline SVG string (no three.js: phones use it too).
// TT.views.items = {update(v,w,dt), event(v,w,e)}: pickups, nets, soap, and effects on tubs.
(function () {
  const TT = window.TT = window.TT || {};

  // ---------- icons: one house style. 48 grid, ink outline 3, round joins, flat fills, one cream highlight ----------
  const INK = '#173a40', CREAM = '#f4f1e6', CORAL = '#e4572e', MUSTARD = '#f2b632', SEA = '#1f8a93', SEAL = '#4fb9b4', SKY = '#8fd3e8', GREEN = '#2f9e5b', PINK = '#e86fa4';
  const thick = (ds, fill, w) => ds.map(d => `<path d="${d}" stroke-width="${w + 6}"/>`).join('') + ds.map(d => `<path d="${d}" stroke="${fill}" stroke-width="${w}"/>`).join('');
  const hi = d => `<path d="${d}" stroke="${CREAM}" stroke-width="2"/>`;
  const ICONS = {
    anchor: () => thick(['M24 15V40', 'M15 20H33', 'M10.5 30Q12.5 41 24 41Q35.5 41 37.5 30'], SEA, 4) +
      `<circle cx="24" cy="9.5" r="4.5" stroke-width="3" fill="${CREAM}"/>` +
      `<path d="M6 32L10.5 24.5L15 32Z" fill="${SEA}"/><path d="M33 32L37.5 24.5L42 32Z" fill="${SEA}"/>` + hi('M23.2 24V35'),
    foghorn: () => `<path d="M10 20H17L33 10.5Q37.5 24 33 37.5L17 28H10Z" fill="${MUSTARD}"/>` +
      `<ellipse cx="33" cy="24" rx="3.6" ry="13.5" fill="${CORAL}"/><rect x="5" y="19" width="6" height="10" rx="2.5" fill="${CORAL}"/>` +
      `<path d="M40.5 15.5Q44.5 24 40.5 32.5"/>` + hi('M18.5 21.5L29 15'),
    kelp: () => `<path d="M21 13C16 9 17 4 21 2C22 6 25 8 24 12Z" fill="${SEAL}"/><path d="M27 13C29 8 33 7 36 8C34 10 32 13 30 15Z" fill="${SEAL}"/>` +
      `<circle cx="24" cy="27.5" r="14.5" fill="${GREEN}"/>` +
      `<path d="M17 15.5V39.5M24 13.5V41.5M31 15.5V39.5M12 20.5H36M10 27.5H38M12 34.5H36" stroke="${CREAM}" stroke-width="1.6"/>` +
      `<circle cx="24" cy="27.5" r="14.5"/>` + [[13, 37], [24, 42], [35, 37]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${MUSTARD}" stroke-width="2.4"/>`).join(''),
    bubble: () => `<circle cx="23" cy="26" r="15.5" fill="${SKY}"/>` + `<path d="M13.5 22Q15.5 14.5 23 12.5" stroke="${CREAM}" stroke-width="3"/><circle cx="13.6" cy="27.5" r="1.7" fill="${CREAM}" stroke="none"/>` +
      `<circle cx="39.5" cy="10" r="4" fill="${SKY}" stroke-width="2.4"/><circle cx="41" cy="36" r="2.6" fill="${SKY}" stroke-width="2.2"/>`,
    soap: () => `<circle cx="15" cy="14" r="4.5" fill="${SKY}" stroke-width="2.4"/><circle cx="26.5" cy="9.5" r="5.5" fill="${SKY}" stroke-width="2.4"/><circle cx="36" cy="16" r="3.2" fill="${SKY}" stroke-width="2.2"/>` +
      `<rect x="7.5" y="21.5" width="33" height="18" rx="6" fill="${PINK}"/>` + hi('M13 26.5H27') + `<path d="M7 44H18M25 44H41" stroke-width="2.4"/>`,
    spring: () => thick(['M15.5 38.5L32.5 34L15.5 29L32.5 24L15.5 19'], MUSTARD, 3.6) +
      `<rect x="10" y="38" width="28" height="6" rx="3" fill="${SEA}"/><rect x="10" y="6" width="28" height="11" rx="5.5" fill="${CORAL}"/>` + hi('M15 10H26'),
    magnet: () => `<path d="M8 8H18V26A6 6 0 0 0 30 26V8H40V26A16 16 0 0 1 8 26Z" fill="${CORAL}"/><path d="M8 8H18V16H8ZM30 8H40V16H30Z" fill="${CREAM}"/>` + hi('M12.5 21V26.5A11.5 11.5 0 0 0 16 34'),
    shield: () => `<path d="M24 5Q32 9.5 41 10Q41.5 32 24 43.5Q6.5 32 7 10Q16 9.5 24 5Z" fill="${SEAL}"/><path d="M24 14L27 21L34.5 21.6L28.8 26.5L30.6 34L24 30L17.4 34L19.2 26.5L13.5 21.6L21 21Z" fill="${MUSTARD}" stroke-width="2.4"/>` + hi('M12 15Q12 24 15.5 30'),
    bomb: () => `<path d="M30 16Q33 7 40 9"/><circle cx="21" cy="28" r="15" fill="${SEA}"/><rect x="26" y="12.5" width="10" height="7" rx="2" transform="rotate(42 31 16)" fill="${MUSTARD}"/><path d="M41 3V7M45.5 5L43 8M46 11H42.5" stroke="${CORAL}" stroke-width="2.8"/>` + hi('M11.5 28Q12 20 19 18')
  };
  ICONS.heavy = () => `<path d="M17 17A7.5 7.5 0 1 1 31 17" stroke-width="5"/><path d="M14 17H34L41 40Q41 43 38 43H10Q7 43 7 40Z" fill="${INK}"/><path d="M17 23L13.5 36" stroke="${CREAM}" stroke-width="2.6"/>`;
  const NAMES = { magnet: 'Magnet', shield: 'Shield', heavy: 'Dead Weight', bomb: 'Bomb' };
  TT.itemIcon = id => {
    const f = ICONS[id]; if (!f) return '';
    const name = (TT.items && TT.items[id] && TT.items[id].name) || NAMES[id] || id;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${name}">${f()}</svg>`;
  };

  const T = window.THREE; if (!T || !TT.PAL) return; // phones: icons only

  // ---------- 3D ----------
  const PAL = TT.PAL, C = PAL.itemv = { glass: 0x4fb9b4, rope: 0xead6a0, ring: 0xf2b632, kelp: 0x2f9e5b, kelpLeaf: 0x4fb9b4, cork: 0xf2b632, soap: 0xfbf8ee, suds: 0x8fd3e8, iron: 0x3d4b4d, spring: 0xf2b632, pad: 0xe4572e, bubble: 0x8fd3e8, wave: 0xf4f1e6, brass: 0xe0a83c };
  const UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const HALO = TT.ITEM.grab / .95; // the ring's own radius is .95: this draws it as wide as IT.grab, so the middle of the car inside it takes the pickup
  let st = null;

  function mergeInto(list) { // [[geometry, pos, rot, scale]] -> one geometry
    const qs = list.map(([g, p, r, s]) => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.applyMatrix4(M.compose(V.set(...(p || [0, 0, 0])), Q.setFromEuler(E.set(...(r || [0, 0, 0]))), S.set(...(s || [1, 1, 1])))); return q; });
    let n = 0; qs.forEach(q => n += q.attributes.position.count); const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (const q of qs) { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; q.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.computeBoundingSphere(); return g;
  }
  function setup(v) {
    const root = new T.Group(); v.fx.add(root);
    const mat = (c, o) => TT.mat(c, o);
    const s = { v, root, tubs: [], rings: [], mats: {}, geo: {} };
    s.mats = {
      glass: mat(C.glass, { roughness: .08, metalness: .1, transparent: true, opacity: .82 }), rope: mat(C.rope), ring: mat(C.ring, { transparent: true, opacity: .9 }),
      kelp: mat(C.kelp), leaf: mat(C.kelpLeaf), cork: mat(C.cork), soap: mat(C.soap, { roughness: .2, transparent: true, opacity: .9 }), suds: mat(C.suds, { roughness: .1, transparent: true, opacity: .8 }),
      iron: mat(C.iron, { metalness: .35, roughness: .5 }), spring: mat(C.spring, { metalness: .3, roughness: .35 }), pad: mat(C.pad),
      bubble: mat(C.bubble, { roughness: .03, metalness: .2, transparent: true, opacity: .28, depthWrite: false }), brass: mat(C.brass, { metalness: .4, roughness: .35 })
    };
    const G = s.geo = {
      glass: new T.SphereGeometry(.5, 18, 12),
      net: mergeInto([[new T.TorusGeometry(.51, .035, 5, 24), null, [Math.PI / 2, 0, 0]], [new T.TorusGeometry(.51, .035, 5, 24)], [new T.TorusGeometry(.51, .035, 5, 24), null, [0, Math.PI / 2, 0]], [new T.CylinderGeometry(.03, .03, .3, 5), [0, .62, 0]]]),
      ring: new T.TorusGeometry(.95, .07, 6, 32),
      netBall: mergeInto([[new T.IcosahedronGeometry(.45, 1)], ...[0, 1, 2, 3, 4].map(i => [new T.ConeGeometry(.12, .7, 4), [Math.cos(i * 1.26) * .35, .3, Math.sin(i * 1.26) * .35], [Math.sin(i * 1.26) * .6, 0, -Math.cos(i * 1.26) * .6], [1, 1, .35]])]),
      netMat: mergeInto([[new T.CylinderGeometry(1.15, 1.25, .06, 9)], ...[0, 1, 2, 3, 4, 5, 6].map(i => [new T.ConeGeometry(.16, .9, 4), [Math.cos(i * .9) * .8, .06, Math.sin(i * .9) * .8], [Math.PI / 2, i * .9 + 1.2, 0], [1, 1, .3]])]),
      corks: mergeInto([0, 1, 2, 3].map(i => [new T.SphereGeometry(.13, 8, 6), [Math.cos(i * 1.57 + .4) * 1.15, .1, Math.sin(i * 1.57 + .4) * 1.15]])),
      soap: new T.CylinderGeometry(1, 1, .04, 18), sud: new T.SphereGeometry(.16, 8, 6),
      wave: new T.TorusGeometry(1, .09, 5, 48),
      anchor: mergeInto([[new T.CylinderGeometry(.09, .09, 1.1, 8), [0, .55, 0]], [new T.BoxGeometry(.75, .1, .1), [0, .95, 0]], [new T.TorusGeometry(.14, .05, 6, 14), [0, 1.22, 0]], [new T.TorusGeometry(.48, .09, 6, 18, Math.PI), [0, .45, 0], [0, 0, Math.PI]], [new T.ConeGeometry(.16, .3, 4), [-.5, .48, 0]], [new T.ConeGeometry(.16, .3, 4), [.5, .48, 0]]]),
      chain: mergeInto([0, 1, 2, 3].map(i => [new T.TorusGeometry(.12, .035, 5, 10), [-.25 - i * .2, .35 - i * .07, 0], [i % 2 ? Math.PI / 2 : 0, 0, 0], [1.3, 1, 1]])),
      coil: new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => new T.Vector3(i / 40 * .45, Math.cos(i / 40 * Math.PI * 10) * .2, Math.sin(i / 40 * Math.PI * 10) * .2))), 80, .035, 5),
      pad: new T.CylinderGeometry(.32, .32, .14, 16),
      bubble: new T.SphereGeometry(1, 24, 16),
      tangle: mergeInto([[new T.TorusGeometry(.95, .08, 5, 28), null, [Math.PI / 2, 0, 0]], [new T.TorusGeometry(.9, .06, 5, 28), [0, .35, 0], [Math.PI / 2 + .3, 0, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [new T.ConeGeometry(.14, .7, 4), [Math.cos(i * 1.05) * .95, .2, Math.sin(i * 1.05) * .95], [0, -i * 1.05, .9], [1, 1, .3]])]),
      horn: mergeInto([[new T.CylinderGeometry(.32, .06, .7, 14, 1, true), [0, 0, 0], [0, 0, -Math.PI / 2]], [new T.CylinderGeometry(.07, .07, .25, 8), [-.45, 0, 0], [0, 0, Math.PI / 2]]])
    };
    G.horn.computeVertexNormals();
    // Magnet and shield: things you drive over that work at once, so on the floor they are the thing itself, not a float with something in it.
    G.magnet = mergeInto([[new T.TorusGeometry(.42, .17, 10, 24, Math.PI)], [new T.CylinderGeometry(.17, .17, .42, 12), [-.42, -.21, 0]], [new T.CylinderGeometry(.17, .17, .42, 12), [.42, -.21, 0]]]);
    G.tips = mergeInto([[new T.CylinderGeometry(.175, .175, .24, 12), [-.42, -.54, 0]], [new T.CylinderGeometry(.175, .175, .24, 12), [.42, -.54, 0]]]);
    const outline = new T.Shape(); outline.moveTo(0, .72); outline.quadraticCurveTo(.3, .56, .62, .54); outline.quadraticCurveTo(.64, -.28, 0, -.74); outline.quadraticCurveTo(-.64, -.28, -.62, .54); outline.quadraticCurveTo(-.3, .56, 0, .72);
    G.shield = new T.ExtrudeGeometry(outline, { depth: .16, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); G.shield.translate(0, 0, -.08);
    const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .15 : .36; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(0, r); } G.star = new T.ExtrudeGeometry(star, { depth: .36, bevelEnabled: false }); G.star.translate(0, 0, -.18);
    G.weight = mergeInto([[new T.CylinderGeometry(.42, .68, .8, 16)], [new T.CylinderGeometry(.7, .7, .1, 16), [0, -.42, 0]], [new T.TorusGeometry(.27, .09, 8, 18, Math.PI), [0, .4, 0]]]);
    G.guard = mergeInto(Array.from({ length: 12 }, (_, i) => [new T.TorusGeometry(2.15, .1, 6, 6, Math.PI / 9), null, [Math.PI / 2, 0, i * Math.PI / 6]]));
    Object.assign(s.mats, { red: mat(PAL.coral, { roughness: .4 }), cream: mat(PAL.rail, { roughness: .35, metalness: .2 }), guard: mat(C.glass, { roughness: .3 }), star: mat(PAL.mustard) });
    const inst = (g, m, n, shadow) => { const im = new T.InstancedMesh(g, m, n); im.count = 0; im.castShadow = !!shadow; im.frustumCulled = false; root.add(im); return im; };
    s.pk = { glass: inst(G.glass, s.mats.glass, 16, true), net: inst(G.net, s.mats.rope, 16, true), ring: inst(G.ring, s.mats.ring, 16) };
    s.gv = { magnet: inst(G.magnet, s.mats.red, 8, true), tips: inst(G.tips, s.mats.cream, 8, true), shield: inst(G.shield, s.mats.guard, 8, true), star: inst(G.star, s.mats.star, 8, true), mring: inst(G.ring, s.mats.red, 8), sring: inst(G.ring, s.mats.guard, 8), weight: inst(G.weight, s.mats.iron = mat(0x3b3f44, { roughness: .38, metalness: .55 }), 12, true), wring: inst(G.ring, s.mats.star, 12), spot: inst(G.ring, s.mats.spot = mat(C.ring, { transparent: true, opacity: .75 }), 4) };
    const rod = new T.BoxGeometry(1, 1, 1), lit = c => new T.MeshBasicMaterial({ color: c }); s.bolt = { edge: inst(rod, lit(0xffffff), 8 * BOLT), core: inst(rod, lit(0xffffff), 8 * BOLT), n: 0 }; for (const k of ['edge', 'core']) s.bolt[k].instanceColor = new T.InstancedBufferAttribute(new Float32Array(8 * BOLT * 3), 3); // the lightning from a magnet to what it holds
    s.soap = { pad: inst(G.soap, s.mats.soap, 160), sud: inst(G.sud, s.mats.suds, 480) };
    s.kelp = { ball: inst(G.netBall, s.mats.kelp, 16, true), mat: inst(G.netMat, s.mats.kelp, 16), cork: inst(G.corks, s.mats.cork, 16) };
    return s;
  }
  function ensure(v) { if (!st || st.v !== v || st.root.parent !== v.fx) st = setup(v); return st; }
  const put = (im, i, x, y, z, rx, ry, rz, sx, sy, sz) => { im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy == null ? sx : sy, sz == null ? sx : sz))); };
  // Lightning between a car's nose and the puck: a jagged line that jumps about, thick when the grip is strong, a thread while a rival is in the way.
  const BOLT = 14, tint = new T.Color(), jag = (i, k, n) => { const a = Math.sin((i * 57 + k * 131 + n * 17.3) * 12.9898) * 43758.5453; return (a - Math.floor(a)) * 2 - 1; };
  function bolt(s, v, w, t, i, y, t0) {
    const l = t.link, p = l && l.p; if (!p || p.dead || w.phase === 'over') return; const nose = 1.75 * t.r, x0 = t.x + Math.cos(t.a) * nose, z0 = t.z + Math.sin(t.a) * nose, y0 = y + .75, y1 = floorY(w, p.x, p.z) + (p.y || 0) + Math.min(1.1, (p.r || .75) * .8);
    const dx = p.x - x0, dz = p.z - z0, L = Math.hypot(dx, dz); if (L < .3) return; const beat = still.matches ? 0 : Math.floor(t0 * 22), wide = l.cut ? .07 : l.far ? .12 : .1 + .2 * l.near, amp = Math.min(1.1, .12 * L) * (l.cut ? 1.4 : 1); let X = x0, Y = y0, Z = z0;
    for (let k = 1; k <= BOLT; k++) { const u = k / BOLT, j = k === BOLT ? 0 : jag(i, k, beat) * amp * Math.sin(Math.PI * u) ** .5, nx = x0 + dx * u - dz / L * j, nz = z0 + dz * u + dx / L * j, ny = y0 + (y1 - y0) * u + (k === BOLT ? 0 : jag(k, i, beat) * .15), ex = nx - X, ey = ny - Y, ez = nz - Z, q = Math.hypot(ex, ey, ez), ry = -Math.atan2(ez, ex), rz = Math.asin(ey / q), b = s.bolt;
      E.set(0, ry, rz, 'YZX'); Q.setFromEuler(E); E.order = 'XYZ'; V.set((X + nx) / 2, (Y + ny) / 2, (Z + nz) / 2); b.edge.setMatrixAt(b.n, M.compose(V, Q, S.set(q + wide * .9, wide * 1.2, wide * 2.4))); b.edge.setColorAt(b.n, tint.setHex(PAL.seats[t.id % 8]).convertSRGBToLinear());
      V.y += wide * .5; b.core.setMatrixAt(b.n, M.compose(V, Q, S.set(q + wide * .4, wide * 1.2, wide))); b.core.setColorAt(b.n++, tint.setHex(l.cut ? PAL.rail : 0xfff27a).convertSRGBToLinear()); X = nx; Y = ny; Z = nz; }
  }
  const done = (im, n) => { im.count = n; im.instanceMatrix.needsUpdate = true; };
  const floorY = (w, x, z) => { const f = w.floorAt(x, z); return f ? f.h || 0 : 0; };

  // Effects that ride a tub: made once per tub, parented to its group so they follow it.
  function tubFx(s, v, i) {
    if (s.tubs[i] && s.tubs[i].host === v.tubs[i]) return s.tubs[i];
    const host = v.tubs[i], G = s.geo, m = s.mats, add = (g, mt, shadow) => { const o = new T.Mesh(g, mt); o.castShadow = !!shadow; o.visible = false; host.add(o); return o; };
    const anchor = new T.Group(); anchor.add(new T.Mesh(G.anchor, m.iron), new T.Mesh(G.chain, m.iron)); anchor.children[0].position.set(-1.65, 0, 0); anchor.children[0].rotation.set(0, 0, 1.25); anchor.children[1].position.set(-.6, .2, 0); anchor.visible = false; anchor.traverse(o => o.castShadow = true); host.add(anchor);
    const spring = new T.Group(); const coil = new T.Mesh(G.coil, m.spring), pad = new T.Mesh(G.pad, m.pad); coil.position.set(.92, .55, 0); pad.position.set(1.42, .55, 0); pad.rotation.z = Math.PI / 2; spring.add(coil, pad); spring.visible = false; host.add(spring);
    const horn = add(G.horn, m.brass, true); horn.position.set(.2, 1.7, .35);
    const magnet = new T.Group(); magnet.add(new T.Mesh(G.magnet, m.red), new T.Mesh(G.tips, m.cream)); magnet.rotation.set(Math.PI / 2, 0, Math.PI / 2); magnet.position.set(1.5, .75, 0); magnet.scale.setScalar(1.45); magnet.visible = false; magnet.traverse(o => o.castShadow = true); host.add(magnet); // on the nose, open end forward
    const guard = add(G.guard, m.guard, true); guard.position.y = .5;
    return (s.tubs[i] = { magnet, guard, pull: 0, bat: 0, host, anchor, spring, coil, pad, bubble: add(G.bubble, m.bubble), tangle: add(G.tangle, m.kelp, true), horn, hornT: 0, boing: 0, pop: 0, hadFloat: false });
  }
  function ring(s, x, y, z, r0, r1, life, colour, opacity) {
    let r = s.rings.find(q => q.t >= q.life);
    if (!r) { if (s.rings.length > 14) return; r = { mesh: new T.Mesh(s.geo.wave, TT.mat(colour, { transparent: true, opacity, depthWrite: false })) }; r.mesh.rotation.x = Math.PI / 2; s.root.add(r.mesh); s.rings.push(r); }
    else r.mesh.material.color.copy(TT.col(colour));
    Object.assign(r, { x, y, z, r0, r1, life, t: 0, o: opacity }); r.mesh.visible = true;
  }

  TT.views.items = {
    update(v, w, dt) {
      const s = ensure(v), t0 = w.t; if (TT.views.saws) TT.views.saws.update(v, w, dt); if (TT.views.smash) TT.views.smash.update(v, w, dt); // this view runs in every mode, so the saws ride on it
      // pickups: glass fishing floats in a rope net, bobbing over a ring on the deck
      let n = 0, ns = 0, nd = 0, nk = 0, nm = 0, ng = 0, nh = 0, nw = 0, nr = 0;
      for (const p of w.props) {
        if (p.kind === 'pickup' && p.gives) {
          const y = floorY(w, p.x, p.z), b = Math.sin(t0 * 2.6 + p.id) * .14, sp = still.matches ? .4 : Math.sin(t0 * 1.4 + p.id) * .5, born = Math.min(1, p.age * 3, p.life * 2), grow = born * 4, k = born * HALO * (1 + Math.sin(t0 * 2.6 + p.id) * .04);
          if (p.gives === 'magnet' && ng < 8) { put(s.gv.magnet, ng, p.x, y + 2.2 + b, p.z, -.95, sp, 0, grow); put(s.gv.tips, ng, p.x, y + 2.2 + b, p.z, -.95, sp, 0, grow); put(s.gv.mring, ng++, p.x, y + .08, p.z, Math.PI / 2, 0, 0, k); }
          else if (p.gives === 'shield' && nh < 8) { put(s.gv.shield, nh, p.x, y + 2.2 + b, p.z, -.95, sp, 0, grow); put(s.gv.star, nh, p.x, y + 2.2 + b, p.z, -.95, sp, 0, grow); put(s.gv.sring, nh++, p.x, y + .08, p.z, Math.PI / 2, 0, 0, k); }
          else if (p.gives === 'heavy' && nw < 10) { put(s.gv.weight, nw++, p.x, y + 2.2 + b, p.z, -.35, sp, 0, grow); put(s.gv.wring, nr++, p.x, y + .08, p.z, Math.PI / 2, 0, 0, k); }
        } else if ((p.kind === 'puck' || p.kind === 'ball') && p.heavy > 0 && nw < 12) { // the weight sits on the puck, lands with a drop and shivers before it lifts off
          const y = floorY(w, p.x, p.z) + (p.y || 0) + (p.kind === 'ball' ? p.r * 2 : .45), age = TT.ITEM.heavy.time - p.heavy, fall = Math.max(0, 1 - age * 4) ** 2 * 7, sh = p.heavy < 1.4 && !still.matches ? Math.sin(t0 * 40) * .07 : 0, k = (p.r || 1) * 1.15 * Math.min(1, p.heavy * 5);
          put(s.gv.weight, nw++, p.x + sh, y + .45 * k + fall, p.z, 0, .5, 0, k); put(s.gv.wring, nr++, p.x, floorY(w, p.x, p.z) + .07, p.z, Math.PI / 2, 0, 0, 1.15 + .55 * (p.r || 1));
        } else if (p.kind === 'pickup' && n < 16) {
          const y = floorY(w, p.x, p.z), b = Math.sin(t0 * 2.6 + p.id) * .14, sp = t0 * 1.3 + p.id, born = Math.min(1, p.age * 3, p.life * 2), grow = born * 3.6;
          put(s.pk.glass, n, p.x, y + 2.4 + b, p.z, 0, sp, 0, grow); put(s.pk.net, n, p.x, y + 2.4 + b, p.z, 0, sp, 0, grow);
          put(s.pk.ring, n, p.x, y + .08, p.z, Math.PI / 2, 0, 0, born * HALO * (1 + Math.sin(t0 * 2.6 + p.id) * .04)); n++;
        } else if (p.kind === 'soap' && ns < 160) {
          const y = floorY(w, p.x, p.z), k = Math.min(1, p.age * 6) * Math.min(1, p.life / 1.2);
          put(s.soap.pad, ns, p.x, y + .03, p.z, 0, p.spin, 0, p.r * k * .9, 1, p.r * k * .75);
          for (let j = 0; j < 3 && nd < 480; j++) { const a = p.spin + j * 2.1, rr = p.r * .45; put(s.soap.sud, nd++, p.x + Math.cos(a) * rr, y + .1 + Math.sin(t0 * 3 + j + p.id) * .04, p.z + Math.sin(a) * rr, 0, 0, 0, k * (.7 + .3 * j)); }
          ns++;
        } else if (p.kind === 'kelp') {
          const y = floorY(w, p.x, p.z);
          if (p.fly > 0 && nk < 16) { put(s.kelp.ball, nk++, p.x, y + 1.1 + Math.sin(p.age * 9) * .2, p.z, p.age * 9, p.age * 6, 0, 1); }
          else if (nm < 16) { const k = Math.min(1, p.life / 1.5); put(s.kelp.mat, nm, p.x, y + .04, p.z, 0, p.id, 0, k); put(s.kelp.cork, nm, p.x, y + .04 + Math.sin(t0 * 2 + p.id) * .03, p.z, 0, p.id, 0, k); nm++; }
        }
      }
      let q = 0; if (w.opts.items !== false && w.it) for (const c of w.it.spots || []) if (q < 4 && !w.props.some(p => p.kind === 'pickup' && !p.dead && Math.hypot(p.x - c.x, p.z - c.z) < 3)) { put(s.gv.spot, q++, c.x, floorY(w, c.x, c.z) + .06, c.z, Math.PI / 2, 0, 0, 2.2); } done(s.gv.spot, q); // an empty spot keeps a small ring, so everyone learns where to wait
      done(s.gv.weight, nw); done(s.gv.wring, nr); done(s.gv.magnet, ng); done(s.gv.tips, ng); done(s.gv.mring, ng); done(s.gv.shield, nh); done(s.gv.star, nh); done(s.gv.sring, nh); done(s.pk.glass, n); done(s.pk.net, n); done(s.pk.ring, n); done(s.soap.pad, ns); done(s.soap.sud, nd); done(s.kelp.ball, nk); done(s.kelp.mat, nm); done(s.kelp.cork, nm);
      // effects on tubs
      w.tubs.forEach((t, i) => {
        if (!v.tubs[i]) return; const f = tubFx(s, v, i), on = t.state === 'drive' || t.state === 'fall', fx = t.fx || {};
        f.anchor.visible = on && !!fx.anchor; if (f.anchor.visible) f.anchor.children[0].rotation.x = Math.sin(t0 * 5) * .08 * Math.min(1, Math.hypot(t.vx, t.vz) / 4);
        f.spring.visible = on && !!fx.spring; f.boing = Math.max(0, f.boing - dt * 2.5);
        if (f.spring.visible || f.boing > 0) { f.spring.visible = on; const c = 1 + Math.sin(t0 * 7) * .06 - Math.sin(f.boing * 14) * f.boing * .5; f.coil.scale.x = c; f.pad.position.x = .92 + .5 * c; }
        const fl = on && !!fx.float; f.bubble.visible = fl;
        if (fl) { const end = fx.float < .8 ? Math.sin(t0 * 26) * .05 * (1 - fx.float / .8) : 0, r = (t.r / TT.PHYS.size || 1) * 1.18; f.bubble.scale.set(r * (1 + end), r * (1 - end) * .92, r * (1 + end)); f.bubble.position.y = .65; }
        if (f.hadFloat && !fx.float && on) ring(s, t.x, t.y + .9, t.z, 1, 2.2, .35, C.bubble, .7);
        f.hadFloat = !!fx.float && on;
        f.tangle.visible = on && !!fx.tangle; if (f.tangle.visible) { f.tangle.rotation.y = Math.sin(t0 * 6) * .2; f.tangle.position.y = .55 + Math.sin(t0 * 9) * .05; }
        const ending = v => v < 1.5 && !still.matches && Math.sin(t0 * 24) < -.2; // blinks before it runs out
        f.magnet.visible = on && fx.magnet > 0 && !ending(fx.magnet); if (on && fx.magnet > 0 && (f.pull -= dt) <= 0) { const l = t.link, n = l && !l.cut ? l.near : 0, R = l ? (l.p.r || .75) : 0; f.pull = .45 - .2 * n; ring(s, t.x, t.y + floorY(w, t.x, t.z) + .3, t.z, 4.6, 1.2, .5, PAL.coral, .65 + .35 * n); if (l) ring(s, l.p.x, (l.p.y || 0) + floorY(w, l.p.x, l.p.z) + .3, l.p.z, R + 3, R, .5, PAL.coral, .65 + .35 * n); } // both ends glow, faster and brighter as they close
        if (f.magnet.visible) bolt(s, v, w, t, i, t.y + floorY(w, t.x, t.z), t0);
        f.bat = Math.max(0, f.bat - dt * 3); f.guard.visible = on && fx.shield > 0 && !ending(fx.shield); if (f.guard.visible) { f.guard.rotation.y = still.matches ? 0 : t0 * 1.8; f.guard.scale.setScalar(1 + f.bat * .5); }
        f.hornT = Math.max(0, f.hornT - dt); f.horn.visible = on && f.hornT > 0; if (f.horn.visible) { const k = Math.min(1, (1 - f.hornT) * 6) * Math.min(1, f.hornT * 4); f.horn.scale.set(k, k * (1 + Math.sin(t0 * 40) * .08), k); }
      });
      done(s.bolt.edge, s.bolt.n); done(s.bolt.core, s.bolt.n); s.bolt.edge.instanceColor.needsUpdate = s.bolt.core.instanceColor.needsUpdate = true; s.bolt.n = 0;
      for (const r of s.rings) { if (r.t >= r.life) { r.mesh.visible = false; continue; } r.t += dt; const k = Math.min(1, r.t / r.life), e = 1 - (1 - k) * (1 - k), R = r.r0 + (r.r1 - r.r0) * e; r.mesh.position.set(r.x, r.y, r.z); r.mesh.scale.set(R, R, 1 + R * .1); r.mesh.material.opacity = r.o * (1 - k); }
    },
    event(v, w, e) {
      if (TT.views.saws) TT.views.saws.event(v, w, e); if (TT.views.smash) TT.views.smash.event(v, w, e);
      const s = ensure(v), y = x => (w.floorAt(e.x, e.z) ? floorY(w, e.x, e.z) : -.2) + x;
      if (e.t === 'horn') { const f = tubFx(s, v, e.id); f.hornT = 1; ring(s, e.x, y(.5), e.z, 1.2, TT.ITEM.horn.reach, .7, C.wave, .85); ring(s, e.x, y(.35), e.z, 1, TT.ITEM.horn.reach * .7, .9, C.wave, .6); }
      if (e.t === 'get') ring(s, e.x, y(.4), e.z, .6, 2.2, .45, C.ring, .9);
      if (e.t === 'slam') ring(s, e.x, y(.5), e.z, .8, e.heavy ? 7 : 4, .4, PAL.coral, 1);
      if (e.t === 'power') ring(s, e.x, y(.4), e.z, .6, 2.6, .45, e.gives === 'magnet' ? PAL.coral : C.glass, .9);
      if (e.t === 'heavy') { ring(s, e.x, y(.2), e.z, .8, 4.4, .55, PAL.mustard, .9); v.shake = Math.min(1.2, (v.shake || 0) + .6); }
      if (e.t === 'bat') { const f = tubFx(s, v, e.id); f.bat = 1; ring(s, e.x, y(.5), e.z, .5, 3.2, .35, C.glass, .9); }
      if (e.t === 'boing') { const f = s.tubs[e.id]; if (f) f.boing = 1; ring(s, e.x, y(.6), e.z, .4, 2.4, .4, C.pad, .8); }
      if (e.t === 'launch') ring(s, e.x, y(.2), e.z, .8, 2.6, .5, C.wave, .7);
      if (e.t === 'tangle' || e.t === 'tear') ring(s, e.x, y(.4), e.z, .6, 1.8, .4, C.kelp, .8);
      if (e.t === 'sink' || e.t === 'settle') ring(s, e.x, y(.1), e.z, .5, 1.5, .4, e.t === 'sink' ? C.wave : C.kelp, .6);
    }
  };
})();
