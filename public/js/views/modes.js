// Mode looks. TT.views.modes[id] = {build(v,w), update(v,w,dt), event(v,w,e)}; everything lives in v.fx (rebuilt each match).
// Pearls in clam shells and pearls riding in each car, a panelled beach ball with team goals and team rings,
// paint on the deck boards, and a gull whose strike ring fills in until it dives.
(function () {
  const TT = window.TT, T = window.THREE, P = TT.PAL, PI = Math.PI;
  const C = P.modev = { pearl: 0xf7f3ea, bigPearl: 0xf6dc9a, shell: 0xe86fa4, shellIn: 0xf8d7cf, gull: 0xfbfaf4, wing: 0xc9dcdc, tip: 0x173a40, beak: 0xf2b632, net: 0xf4f1e6, mark: 0x173a40, confetti: [0xe4572e, 0xf2b632, 0xf4f1e6, 0x4fb9b4] };
  const TEAM = TT.TEAM = TT.TEAM || [0xe4572e, 0x2a7de1];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), col = new T.Color(), UP = new T.Vector3(0, 1, 0), AX = new T.Vector3();
  const put = (im, i, x, y, z, s, rx, ry, rz) => { E.set(rx || 0, ry || 0, rz || 0); Q.setFromEuler(E); V.set(x, y, z); S.set(s, s, s); im.setMatrixAt(i, M.compose(V, Q, S)); };
  const hide = (im, used) => { im.count = used; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }; // draw only what is in use
  const inst = (v, geo, mat, n, shadow) => { const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = !!shadow; im.cap = n; hide(im, 0); v.fx.add(im); return im; };
  const floorH = (w, x, z) => { const f = w.floorAt(x, z); return f ? f.h || 0 : 0; };

  // Short-lived bits (confetti, feathers, paint drops): one instanced pool per match, simple ballistic flight.
  function bits(v, geo, mat, n) {
    const im = inst(v, geo, mat, n), list = [];
    im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    return {
      add(x, y, z, vx, vy, vz, c, life, s) { if (list.length >= n) list.shift(); list.push({ x, y, z, vx, vy, vz, c, life, age: 0, s, r: Math.random() * 6, spin: (Math.random() - .5) * 12 }); },
      step(dt, drag) {
        for (let k = list.length - 1; k >= 0; k--) { const b = list[k]; b.age += dt; if (b.age > b.life) { list.splice(k, 1); continue; } b.vy -= 9 * dt; const d = Math.exp(-(drag || 0) * dt); b.vx *= d; b.vz *= d; b.vy = Math.max(b.vy, -3.5 * (drag ? 1 : 3)); b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.z += b.vz * dt; b.r += b.spin * dt; }
        list.forEach((b, i) => { put(im, i, b.x, b.y, b.z, b.s * Math.min(1, (b.life - b.age) * 3), b.r, b.r * .7, b.r * .4); im.setColorAt(i, col.setHex(b.c).convertSRGBToLinear()); });
        hide(im, list.length);
      }
    };
  }
  // Rings under the cars, so the side a car is on can be seen from across the room. Call place(w) every frame.
  function teamRings(v, w) {
    const ring = new T.TorusGeometry(1.25, .09, 6, 32), rs = w.tubs.map(t => { const r = new T.Mesh(ring, TT.mat(TEAM[t.team], { roughness: .6 })); r.rotation.x = PI / 2; r.scale.set(1.3 * TT.PHYS.size, .98 * TT.PHYS.size, 1); v.fx.add(r); return r; });
    return { place: q => q.tubs.forEach((t, i) => { const r = rs[i]; r.visible = t.state === 'drive'; r.position.set(t.x, t.y + floorH(q, t.x, t.z) + .08, t.z); r.rotation.z = t.a; }) };
  }
  TT.vkit = { put, hide, inst, bits, floorH, teamRings }; // shared with the other view files
  const paintOff = v => { v.paintCell = null; };

  // ---------- Overboard ----------
  TT.views.modes.overboard = { build: paintOff };
  TT.views.modes.knockoff = TT.views.modes.overboard; // same deck, same drawing

  // ---------- Pearl Rush ----------
  function shellGeo() { // a scalloped open clam: a shallow ribbed bowl
    const g = new T.SphereGeometry(.62, 20, 8, 0, PI * 2, 0, PI * .38), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), rib = 1 + .07 * Math.cos(a * 10); p.setXYZ(i, x * rib, (.62 - p.getY(i)) * .55, z * rib); } // flipped open side up, resting on the deck
    g.computeVertexNormals(); return g;
  }
  TT.views.modes.pearls = {
    build(v) {
      paintOff(v); const pearl = new T.SphereGeometry(1, 14, 10), small = new T.SphereGeometry(1, 8, 6);
      v.mv = {
        pearls: inst(v, pearl, TT.mat(C.pearl, { roughness: .18, metalness: .15 }), 48, true),
        big: inst(v, pearl, TT.mat(C.bigPearl, { roughness: .15, metalness: .25 }), 6, true),
        shells: inst(v, shellGeo(), TT.mat(C.shell, { side: T.DoubleSide, roughness: .55 }), 54, true),
        held: inst(v, small, TT.mat(C.pearl, { roughness: .18, metalness: .15 }), 8 * 7),
        pops: bits(v, new T.OctahedronGeometry(.12), TT.mat(0xffffff, { roughness: .3 }), 60)
      };
    },
    update(v, w, dt) {
      const s = v.mv; let n = 0, b = 0, sh = 0;
      for (const p of w.props) {
        if (p.kind !== 'pearl') continue; const h = floorH(w, p.x, p.z), bob = still.matches || !p.ground ? 0 : Math.sin(w.t * 2 + p.id) * .05;
        const r = p.r * 1.3; // drawn a little larger than they collide, so they read from the camera
        if (p.big) { if (b < 6) put(s.big, b++, p.x, h + p.y + r + .1 + bob, p.z, r); } else if (n < 48) put(s.pearls, n++, p.x, h + p.y + r + .12 + bob, p.z, r);
        if (p.ground && p.wait <= 0 && sh < 54) put(s.shells, sh++, p.x, h + .02, p.z, p.big ? 2.3 : 1.6, 0, p.id, 0);
      }
      hide(s.pearls, n); hide(s.big, b); hide(s.shells, sh);
      let k = 0; // pearls riding along: a little heap on the car's tail, up to seven shown
      for (const t of w.tubs) {
        if (t.state !== 'drive' && t.state !== 'fall') continue; const h = floorH(w, t.x, t.z), ca = Math.cos(t.a), sa = Math.sin(t.a);
        for (let i = 0; i < Math.min(7, t.score) && k < s.held.cap; i++) {
          const lx = -.62 - (i % 3) * .2, lz = ((i % 3) - 1) * .2 * (i < 3 ? 1 : .6), ly = .95 + Math.floor(i / 3) * .2;
          put(s.held, k++, t.x + lx * ca - lz * sa, t.y + h + ly, t.z + lx * sa + lz * ca, .17);
        }
      }
      hide(s.held, k); s.pops.step(dt, 3);
    },
    event(v, w, e) {
      if (!v.mv || still.matches) return;
      if (e.t === 'pearl') for (let i = 0; i < (e.big ? 10 : 5); i++) { const a = i / (e.big ? 10 : 5) * PI * 2; v.mv.pops.add(e.x, .8, e.z, Math.cos(a) * 3, 3.5, Math.sin(a) * 3, e.big ? C.bigPearl : C.pearl, .45, 1); }
    }
  };

  // ---------- Beach Ball ----------
  function ballGeo(r) { // six panels round the middle, cream caps top and bottom
    const g = new T.SphereGeometry(r, 36, 20).toNonIndexed(), p = g.attributes.position, n = p.count, c = new Float32Array(n * 3);
    const panels = [P.coral, P.rail, P.mustard, P.rail, P.seaLight, P.rail].map(h => TT.col(h)), cap = TT.col(P.rail);
    for (let f = 0; f < n; f += 3) {
      let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(f + j); y += p.getY(f + j); z += p.getZ(f + j); }
      const q = Math.abs(y / 3) > r * .86 ? cap : panels[Math.floor(((Math.atan2(z, x) + PI) / (PI * 2)) * 6) % 6];
      for (let j = 0; j < 3; j++) c.set([q.r, q.g, q.b], (f + j) * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  function goalModel(v, q, team, rink) {
    const g = new T.Group(), out = q.out, along = q.ax === 'x', W = q.w, D = 2.4, H = 2.2;
    const post = TT.mat(TEAM[team], { roughness: .5 }), white = TT.mat(C.net, { roughness: .8 });
    const cyl = new T.CylinderGeometry(.16, .16, H, 12), bar = new T.CylinderGeometry(.13, .13, W, 12), rope = new T.CylinderGeometry(.035, .035, 1, 5);
    const at = (m, a, b, y) => { m.position.set(along ? q.x + out * a : q.x + b, y, along ? q.z + b : q.z + out * a); m.castShadow = true; g.add(m); return m; };
    for (const s of [-1, 1]) { at(new T.Mesh(cyl, post), 0, s * W / 2, H / 2); at(new T.Mesh(cyl, white), D, s * W / 2, H / 2 - .2).scale.y = (H - .4) / H; }
    const top = at(new T.Mesh(bar, post), 0, 0, H); top.rotation.set(along ? PI / 2 : 0, 0, along ? 0 : PI / 2);
    const back = at(new T.Mesh(bar, white), D, 0, H - .4); back.rotation.copy(top.rotation);
    // the net: ropes across the back and the roof, instanced
    const ropes = new T.InstancedMesh(rope, white, 40); let k = 0;
    const line = (a1, b1, y1, a2, b2, y2) => { const x1 = along ? q.x + out * a1 : q.x + b1, z1 = along ? q.z + b1 : q.z + out * a1, x2 = along ? q.x + out * a2 : q.x + b2, z2 = along ? q.z + b2 : q.z + out * a2; V.set(x2 - x1, y2 - y1, z2 - z1); const L = V.length(); Q.setFromUnitVectors(UP, V.normalize()); S.set(1, L, 1); ropes.setMatrixAt(k++, M.compose(AX.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), Q, S)); };
    for (let i = 0; i <= 8; i++) { const b = -W / 2 + W * i / 8; line(D, b, 0, D, b, H - .4); line(0, b, H, D, b, H - .4); }
    for (let j = 1; j <= 4; j++) { const y = (H - .4) * j / 5; line(D, -W / 2, y, D, W / 2, y); }
    for (const s of [-1, 1]) for (let j = 1; j <= 3; j++) line(D * j / 4, s * W / 2, 0, D * j / 4, s * W / 2, H - .1 * j);
    ropes.count = k; g.add(ropes);
    const line0 = at(new T.Mesh(new T.BoxGeometry(along ? .3 : W, .04, along ? W : .3), post), .05, 0, .02); line0.receiveShadow = true; line0.castShadow = false;
    v.fx.add(g);
  }
  TT.views.modes.ball = {
    build(v, w) {
      paintOff(v); const m = w.m;
      v.mv = { ball: new T.Mesh(ballGeo(1.5), TT.mat(0xffffff, { vertexColors: true, roughness: .45 })), spin: new T.Quaternion(), rings: [], confetti: bits(v, new T.PlaneGeometry(.22, .14), TT.mat(0xffffff, { side: T.DoubleSide }), 120) };
      v.mv.ball.castShadow = true; v.mv.ball.visible = false; v.fx.add(v.mv.ball);
      const av = TT.views.arenas[w.arena.id];
      if (!(av && av.ownGoals) && !w.arena.rink) m.nets.forEach((q, k) => goalModel(v, q, k));
      const ring = new T.TorusGeometry(1.25, .09, 6, 32);
      v.mv.rings = w.tubs.map(t => { const r = new T.Mesh(ring, TT.mat(TEAM[t.team], { roughness: .6 })); r.rotation.x = PI / 2; r.scale.set(1.3 * TT.PHYS.size, .98 * TT.PHYS.size, 1); v.fx.add(r); return r; });
    },
    update(v, w, dt) {
      const s = v.mv, p = w.m.ball; s.ball.visible = !!p;
      if (p) {
        const h = floorH(w, p.x, p.z), sp = Math.hypot(p.vx, p.vz);
        if (sp > .05) { AX.set(p.vz, 0, -p.vx).normalize(); s.spin.premultiply(Q.setFromAxisAngle(AX, sp * dt / p.r)); }
        s.ball.scale.setScalar(p.r / 1.5); s.ball.position.set(p.x, h + p.y + p.r, p.z); s.ball.quaternion.copy(s.spin);
      }
      w.tubs.forEach((t, i) => { const r = s.rings[i]; r.visible = t.state === 'drive'; r.position.set(t.x, t.y + floorH(w, t.x, t.z) + .08, t.z); r.rotation.z = t.a; });
      s.confetti.step(dt, 2.2);
    },
    event(v, w, e) {
      if (e.t !== 'goal' || !v.mv || still.matches) return;
      for (let i = 0; i < 70; i++) { const a = Math.random() * PI * 2, s = 2 + Math.random() * 6; v.mv.confetti.add(e.x, 1 + Math.random() * 2, e.z, Math.cos(a) * s, 6 + Math.random() * 6, Math.sin(a) * s, i % 3 ? TEAM[e.team] : C.confetti[i % 4], 2.4, 1); }
    }
  };

  // ---------- Fresh Paint ----------
  TT.views.modes.paint = {
    build(v, w) {
      const seat = w.tubs.map(t => TT.col(P.seats[t.id % 8])), wood = (w.arena.plain ? Array(3).fill(w.arena.plain.floor) : P.deck).map(h => TT.col(h)), seen = new Int16Array(w.cells.size).fill(-2), tmp = new T.Color();
      v.paintCell = (c, i, boards) => {
        if (v.w.mode.id !== 'paint') { v.paintCell = null; return; } // a later match in another mode
        if (seen[i] === c.owner) return; seen[i] = c.owner;
        for (let b = 0; b < 4; b++) {
          const base = wood[(i * 7 + b * 5) % 3];
          if (c.owner < 0) boards.setColorAt(i * 4 + b, base);
          else boards.setColorAt(i * 4 + b, tmp.copy(seat[c.owner]).lerp(base, .1 + ((i * 3 + b) % 4) * .03)); // brush strokes: each board a touch different
        }
      };
      const blob = new T.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, r = 2.5 + .32 * Math.sin(a * 5) + .2 * Math.sin(a * 3 + 1), x = Math.cos(a) * r, y = Math.sin(a) * r * .8; i ? blob.lineTo(x, y) : blob.moveTo(x, y); }
      const flat = new T.ExtrudeGeometry(blob, { depth: .16, bevelEnabled: true, bevelSize: .14, bevelThickness: .1, bevelSegments: 3 });
      v.mv = { drops: bits(v, new T.SphereGeometry(.16, 8, 6), TT.mat(0xffffff, { roughness: .3 }), 160), by: w.tubs.map(() => 0),
        goo: w.tubs.map(() => { const o = new T.Mesh(flat, new T.MeshStandardMaterial({ roughness: .25 })); o.rotation.x = -PI / 2; o.visible = false; o.receiveShadow = true; v.fx.add(o); return o; }) }; // the puddle a caught car sits in, in the colour of whoever caught it
    },
    update(v, w, dt) {
      v.mv.drops.step(dt, 1);
      w.tubs.forEach((t, i) => { const o = v.mv.goo[i], left = t.state === 'drive' && t.fx.goo || 0; o.visible = left > 0; if (left) { const k = Math.min(1, left * 2.5); o.position.set(t.x, floorH(w, t.x, t.z) + .02, t.z); o.rotation.z = i; o.scale.set(k, k, 1); o.material.color.copy(TT.col(P.seats[v.mv.by[i] % 8])); } });
    },
    event(v, w, e) {
      if (e.t === 'caught' && v.mv) v.mv.by[e.id] = e.by;
      if (e.t === 'fill' && v.mv && !still.matches) for (let i = 0, k = Math.max(1, Math.ceil(e.cells.length / 60)); i < e.cells.length; i += k) v.mv.drops.add(e.cells[i][0], .3, e.cells[i][1], Math.random() * 3 - 1.5, 4 + Math.random() * 3, Math.random() * 3 - 1.5, P.seats[e.id % 8], .6, 1);
      if (e.t !== 'paint' || !e.splat || !v.mv || still.matches) return;
      for (let i = 0; i < 14; i++) { const a = Math.random() * PI * 2, s = 3 + Math.random() * 4; v.mv.drops.add(e.x, 1, e.z, Math.cos(a) * s, 4 + Math.random() * 3, Math.sin(a) * s, P.seats[e.id % 8], .7, 1); }
    }
  };

  // ---------- Gull Trouble ----------
  function gullModel() {
    const g = new T.Group(), white = TT.mat(C.gull, { roughness: .7 }), grey = TT.mat(C.wing, { roughness: .7, side: T.DoubleSide }), ink = TT.mat(C.tip, { roughness: .6, side: T.DoubleSide }), beak = TT.mat(C.beak, { roughness: .5 });
    const add = (geo, mat, x, y, z, sx, sy, sz, par) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; (par || g).add(m); return m; };
    const ball = new T.SphereGeometry(1, 18, 12);
    add(ball, white, 0, 0, 0, 1.15, .55, .55);
    add(ball, white, .95, .28, 0, .42, .4, .38);
    add(new T.ConeGeometry(.12, .55, 8), beak, 1.5, .22, 0, 1, 1, 1).rotation.z = -PI / 2;
    for (const s of [-1, 1]) add(ball, ink, 1.18, .38, s * .27, .07, .07, .07);
    add(new T.ConeGeometry(.35, .8, 4), white, -1.3, .02, 0, 1, 1, .35).rotation.z = PI / 2;
    const flat = pts => { const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const geo = new T.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }); geo.rotateX(PI / 2); return geo; };
    const inner = flat([[.45, 0], [.35, 1.4], [-.35, 1.4], [-.5, 0]]), outer = flat([[.35, 0], [.05, 1.25], [-.3, 1.05], [-.35, 0]]), tip = flat([[.05, 1.25], [-.08, 1.85], [-.3, 1.05]]);
    const wing = s => { // shoulder and elbow pivots; outward is +z, mirrored for the left wing
      const root = new T.Group(); root.position.set(.1, .18, s * .3); root.scale.z = s; g.add(root);
      add(inner, grey, 0, 0, 0, 1, 1, 1, root);
      const out = new T.Group(); out.position.set(0, 0, 1.4); root.add(out);
      add(outer, grey, 0, 0, 0, 1, 1, 1, out); add(tip, ink, 0, 0, 0, 1, 1, 1, out);
      return { root, outer: out };
    };
    g.userData.wings = [wing(-1), wing(1)];
    for (const s of [-1, 1]) add(new T.CylinderGeometry(.04, .04, .5, 6), beak, -.2, -.5, s * .15).rotation.z = .3;
    g.scale.setScalar(1.25); return g;
  }
  TT.views.modes.gull = {
    build(v) {
      paintOff(v); const gull = gullModel(); v.fx.add(gull);
      const ring = new T.Mesh(new T.RingGeometry(.9, 1, 48), TT.mat(C.mark, { roughness: .6, transparent: true, opacity: .85, depthWrite: false }));
      const fill = new T.Mesh(new T.CircleGeometry(1, 48), TT.mat(C.mark, { roughness: .6, transparent: true, opacity: .32, depthWrite: false })); // the gull's shadow, growing until it dives
      for (const m of [ring, fill]) { m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 2; v.fx.add(m); }
      v.mv = { gull, ring, fill, a: 0, feathers: bits(v, new T.PlaneGeometry(.3, .12), TT.mat(0xffffff, { side: T.DoubleSide, roughness: .8 }), 60) };
    },
    update(v, w, dt) {
      const s = v.mv, gl = w.m.gull; if (!gl) return;
      const g = s.gull, sp = Math.hypot(gl.vx, gl.vz), dive = gl.phase === 'dive';
      if (sp > .3 && !dive) s.a += TT.angDiff(s.a, Math.atan2(gl.vz, gl.vx)) * Math.min(1, dt * 4);
      if (dive) s.a += TT.angDiff(s.a, Math.atan2(gl.mz - gl.z, gl.mx - gl.x) || s.a) * Math.min(1, dt * 8);
      g.position.set(gl.x, gl.y, gl.z); g.rotation.set(0, -s.a, dive ? -.7 : 0);
      const flap = dive ? .9 : still.matches ? .1 : Math.sin(w.t * (gl.phase === 'rise' ? 11 : 6)) * .45;
      g.userData.wings.forEach((wg, i) => { const k = i ? 1 : -1; wg.root.rotation.x = k * (dive ? -.2 : flap); wg.outer.rotation.x = k * (dive ? -1.1 : flap * .6); wg.root.rotation.y = dive ? k * .6 : 0; });
      const marked = gl.phase === 'mark' || dive;
      s.ring.visible = s.fill.visible = marked;
      if (marked) {
        const R = 2.8, h = floorH(w, gl.mx, gl.mz) + .06, k = gl.phase === 'mark' ? 1 - Math.max(0, gl.t) / 1.6 : 1;
        s.ring.position.set(gl.mx, h + .01, gl.mz); s.ring.scale.setScalar(R);
        s.fill.position.set(gl.mx, h, gl.mz); s.fill.scale.setScalar(Math.max(.05, R * k)); // fills in until the dive
      }
      s.feathers.step(dt, 4);
    },
    event(v, w, e) {
      if (!v.mv) return;
      if (e.t === 'swoop') { v.shake = Math.min(.8, v.shake + .35); if (!still.matches) for (let i = 0; i < 18; i++) { const a = Math.random() * PI * 2, s = 1 + Math.random() * 3; v.mv.feathers.add(e.x, 1.5, e.z, Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s, i % 4 ? C.gull : C.wing, 1.8, 1); } }
    }
  };
})();
