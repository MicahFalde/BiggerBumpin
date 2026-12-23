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
      `<rect x="10" y="38" width="28" height="6" rx="3" fill="${SEA}"/><rect x="10" y="6" width="28" height="11" rx="5.5" fill="${CORAL}"/>` + hi('M15 10H26')
  };
  TT.itemIcon = id => {
    const f = ICONS[id]; if (!f) return '';
    const name = (TT.items && TT.items[id] && TT.items[id].name) || id;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${name}">${f()}</svg>`;
  };

  const T = window.THREE; if (!T || !TT.PAL) return; // phones: icons only

  // ---------- 3D ----------
  const PAL = TT.PAL, C = PAL.itemv = { glass: 0x4fb9b4, rope: 0xead6a0, ring: 0xf2b632, kelp: 0x2f9e5b, kelpLeaf: 0x4fb9b4, cork: 0xf2b632, soap: 0xfbf8ee, suds: 0x8fd3e8, iron: 0x3d4b4d, spring: 0xf2b632, pad: 0xe4572e, bubble: 0x8fd3e8, wave: 0xf4f1e6, brass: 0xe0a83c };
  const UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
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
    const inst = (g, m, n, shadow) => { const im = new T.InstancedMesh(g, m, n); im.count = 0; im.castShadow = !!shadow; im.frustumCulled = false; root.add(im); return im; };
    s.pk = { glass: inst(G.glass, s.mats.glass, 16, true), net: inst(G.net, s.mats.rope, 16, true), ring: inst(G.ring, s.mats.ring, 16) };
    s.soap = { pad: inst(G.soap, s.mats.soap, 160), sud: inst(G.sud, s.mats.suds, 480) };
    s.kelp = { ball: inst(G.netBall, s.mats.kelp, 16, true), mat: inst(G.netMat, s.mats.kelp, 16), cork: inst(G.corks, s.mats.cork, 16) };
    return s;
  }
  function ensure(v) { if (!st || st.v !== v || st.root.parent !== v.fx) st = setup(v); return st; }
  const put = (im, i, x, y, z, rx, ry, rz, sx, sy, sz) => { im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy == null ? sx : sy, sz == null ? sx : sz))); };
  const done = (im, n) => { im.count = n; im.instanceMatrix.needsUpdate = true; };
  const floorY = (w, x, z) => { const f = w.floorAt(x, z); return f ? f.h || 0 : 0; };

  // Effects that ride a tub: made once per tub, parented to its group so they follow it.
  function tubFx(s, v, i) {
    if (s.tubs[i] && s.tubs[i].host === v.tubs[i]) return s.tubs[i];
    const host = v.tubs[i], G = s.geo, m = s.mats, add = (g, mt, shadow) => { const o = new T.Mesh(g, mt); o.castShadow = !!shadow; o.visible = false; host.add(o); return o; };
    const anchor = new T.Group(); anchor.add(new T.Mesh(G.anchor, m.iron), new T.Mesh(G.chain, m.iron)); anchor.children[0].position.set(-1.65, 0, 0); anchor.children[0].rotation.set(0, 0, 1.25); anchor.children[1].position.set(-.6, .2, 0); anchor.visible = false; anchor.traverse(o => o.castShadow = true); host.add(anchor);
    const spring = new T.Group(); const coil = new T.Mesh(G.coil, m.spring), pad = new T.Mesh(G.pad, m.pad); coil.position.set(.92, .55, 0); pad.position.set(1.42, .55, 0); pad.rotation.z = Math.PI / 2; spring.add(coil, pad); spring.visible = false; host.add(spring);
    const horn = add(G.horn, m.brass, true); horn.position.set(.2, 1.7, .35);
    return (s.tubs[i] = { host, anchor, spring, coil, pad, bubble: add(G.bubble, m.bubble), tangle: add(G.tangle, m.kelp, true), horn, hornT: 0, boing: 0, pop: 0, hadFloat: false });
  }
  function ring(s, x, y, z, r0, r1, life, colour, opacity) {
    let r = s.rings.find(q => q.t >= q.life);
    if (!r) { if (s.rings.length > 14) return; r = { mesh: new T.Mesh(s.geo.wave, TT.mat(colour, { transparent: true, opacity, depthWrite: false })) }; r.mesh.rotation.x = Math.PI / 2; s.root.add(r.mesh); s.rings.push(r); }
    else r.mesh.material.color.copy(TT.col(colour));
    Object.assign(r, { x, y, z, r0, r1, life, t: 0, o: opacity }); r.mesh.visible = true;
  }

  TT.views.items = {
    update(v, w, dt) {
      const s = ensure(v), t0 = w.t;
      // pickups: glass fishing floats in a rope net, bobbing over a ring on the deck
      let n = 0, ns = 0, nd = 0, nk = 0, nm = 0;
      for (const p of w.props) {
        if (p.kind === 'pickup' && n < 16) {
          const y = floorY(w, p.x, p.z), b = Math.sin(t0 * 2.6 + p.id) * .14, sp = t0 * 1.3 + p.id, grow = Math.min(1, p.age * 3);
          put(s.pk.glass, n, p.x, y + 1.05 + b, p.z, 0, sp, 0, grow); put(s.pk.net, n, p.x, y + 1.05 + b, p.z, 0, sp, 0, grow);
          put(s.pk.ring, n, p.x, y + .08, p.z, Math.PI / 2, 0, 0, grow * (1 + Math.sin(t0 * 2.6 + p.id) * .06)); n++;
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
      done(s.pk.glass, n); done(s.pk.net, n); done(s.pk.ring, n); done(s.soap.pad, ns); done(s.soap.sud, nd); done(s.kelp.ball, nk); done(s.kelp.mat, nm); done(s.kelp.cork, nm);
      // effects on tubs
      w.tubs.forEach((t, i) => {
        if (!v.tubs[i]) return; const f = tubFx(s, v, i), on = t.state === 'drive' || t.state === 'fall', fx = t.fx || {};
        f.anchor.visible = on && !!fx.anchor; if (f.anchor.visible) f.anchor.children[0].rotation.x = Math.sin(t0 * 5) * .08 * Math.min(1, Math.hypot(t.vx, t.vz) / 4);
        f.spring.visible = on && !!fx.spring; f.boing = Math.max(0, f.boing - dt * 2.5);
        if (f.spring.visible || f.boing > 0) { f.spring.visible = on; const c = 1 + Math.sin(t0 * 7) * .06 - Math.sin(f.boing * 14) * f.boing * .5; f.coil.scale.x = c; f.pad.position.x = .92 + .5 * c; }
        const fl = on && !!fx.float; f.bubble.visible = fl;
        if (fl) { const end = fx.float < .8 ? Math.sin(t0 * 26) * .05 * (1 - fx.float / .8) : 0, r = (t.r || 1) * 1.18; f.bubble.scale.set(r * (1 + end), r * (1 - end) * .92, r * (1 + end)); f.bubble.position.y = .65; }
        if (f.hadFloat && !fx.float && on) ring(s, t.x, t.y + .9, t.z, 1, 2.2, .35, C.bubble, .7);
        f.hadFloat = !!fx.float && on;
        f.tangle.visible = on && !!fx.tangle; if (f.tangle.visible) { f.tangle.rotation.y = Math.sin(t0 * 6) * .2; f.tangle.position.y = .55 + Math.sin(t0 * 9) * .05; }
        f.hornT = Math.max(0, f.hornT - dt); f.horn.visible = on && f.hornT > 0; if (f.horn.visible) { const k = Math.min(1, (1 - f.hornT) * 6) * Math.min(1, f.hornT * 4); f.horn.scale.set(k, k * (1 + Math.sin(t0 * 40) * .08), k); }
      });
      for (const r of s.rings) { if (r.t >= r.life) { r.mesh.visible = false; continue; } r.t += dt; const k = Math.min(1, r.t / r.life), e = 1 - (1 - k) * (1 - k), R = r.r0 + (r.r1 - r.r0) * e; r.mesh.position.set(r.x, r.y, r.z); r.mesh.scale.set(R, R, 1 + R * .1); r.mesh.material.opacity = r.o * (1 - k); }
    },
    event(v, w, e) {
      const s = ensure(v), y = x => (w.floorAt(e.x, e.z) ? floorY(w, e.x, e.z) : -.2) + x;
      if (e.t === 'horn') { const f = tubFx(s, v, e.id); f.hornT = 1; ring(s, e.x, y(.5), e.z, 1.2, TT.ITEM.horn.reach, .7, C.wave, .85); ring(s, e.x, y(.35), e.z, 1, TT.ITEM.horn.reach * .7, .9, C.wave, .6); }
      if (e.t === 'get') ring(s, e.x, y(.4), e.z, .6, 2.2, .45, C.ring, .9);
      if (e.t === 'boing') { const f = s.tubs[e.id]; if (f) f.boing = 1; ring(s, e.x, y(.6), e.z, .4, 2.4, .4, C.pad, .8); }
      if (e.t === 'launch') ring(s, e.x, y(.2), e.z, .8, 2.6, .5, C.wave, .7);
      if (e.t === 'tangle' || e.t === 'tear') ring(s, e.x, y(.4), e.z, .6, 1.8, .4, C.kelp, .8);
      if (e.t === 'sink' || e.t === 'settle') ring(s, e.x, y(.1), e.z, .5, 1.5, .4, e.t === 'sink' ? C.wave : C.kelp, .6);
    }
  };
})();
