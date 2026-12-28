// 3D view core: scene, sun, sea, deck hatches, shared camera. Plug-ins:
//   TT.views.arenas[id] = { build(v,w), update(v,w,dt), event(v,w,e) }   add meshes to v.arena
//   TT.views.modes[id]  = same shape                                      add meshes to v.fx
//   TT.makeTub(seat) -> THREE.Group with userData.update(t,w,dt)          (tubs.js replaces the placeholder)
//   TT.views.items = { update(v,w,dt), event(v,w,e) }
(function () {
  const TT = window.TT, T = window.THREE, C = TT.CELL;
  TT.views = { arenas: {}, modes: {}, items: null };
  const PAL = TT.PAL = { sky: 0x0e1719, haze: 0x182629, sea: 0x0d2e33, seaLight: 0x2c8c86, deck: [0xd9a066, 0xcf9459, 0xe0ab74], under: 0x7a4a2b, rail: 0xf4f1e6, sun: 0xfff1dc, coral: 0xe4572e, mustard: 0xf2b632, ink: 0x173a40,
    seats: [0xe4572e, 0x2a7de1, 0xf2b632, 0x2f9e5b, 0xe86fa4, 0x7b4b2a, 0xf4f1e6, 0x173a40] };
  // Always make colours through TT.col / TT.mat: r128 needs hex values converted to linear light.
  TT.col = c => new T.Color(c).convertSRGBToLinear();
  // One plain lighting model for everything: it looks the same on these matte colours and costs a laptop's built-in graphics about half as much. roughness still says how shiny.
  TT.mat = (c, o) => { const p = Object.assign({ color: TT.col(c), roughness: .75 }, o), k = 1 - p.roughness, chrome = p.metalness >= .3; if (TT.skyBox && !p.envMap && (chrome || p.roughness <= .36)) Object.assign(p, { envMap: TT.skyBox(), combine: chrome ? T.MixOperation : T.AddOperation, reflectivity: chrome ? Math.min(.7, p.metalness) : .1 }); delete p.roughness; delete p.metalness; return new T.MeshPhongMaterial(Object.assign({ specular: new T.Color(k * .22, k * .22, k * .22), shininess: 8 + 60 * k * k }, p)); };
  TT.makeTub = TT.makeTub || function (s) {
    const g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(1, .8, .8, 20), TT.mat(PAL.seats[s.id % 8])); b.position.y = .55; b.castShadow = true;
    const n = new T.Mesh(new T.BoxGeometry(.5, .2, .3), TT.mat(PAL.rail)); n.position.set(.8, .8, 0); g.add(b, n); return g;
  };
  TT.createView = function (canvas) {
    const v = { canvas, shake: 0, tubs: [] };
    const r = v.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    let sharp = 1; const ratio = (W, H) => Math.min(devicePixelRatio, 1.75, Math.sqrt(2.6e6 / Math.max(1, W * H))) * sharp; // never more than 2.6 million pixels, however big the screen
    const s = v.scene = new T.Scene(); s.background = TT.col(PAL.sky); s.fog = new T.Fog(0, 84 * TT.ROOM, 205 * TT.ROOM); s.fog.color = TT.col(PAL.haze);
    v.room = 0; v.foot = .11; // share of the screen under the player cards: the camera frames play above it
    v.cam = new T.PerspectiveCamera(38, 1, 1, 700);
    s.add(new T.HemisphereLight(0xc9e2e4, 0x6a5138, .56)); // floodlights over the deck, warm street light bounced up from below
    const sun = v.sun = new T.DirectionalLight(PAL.sun, .9); sun.position.set(-22, 38, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 1840);
    Object.assign(sun.shadow.camera, { near: 2, far: 109 * TT.ROOM }); sun.shadow.bias = -.0006; s.add(sun, sun.target);
    // The sun's shadow picture covers only what is on screen, so shadows stay sharp close up. It moves in whole pixels: they do not crawl.
    const RAY = sun.position.clone().normalize(), ACROSS = new T.Vector3(0, 1, 0).cross(RAY).normalize(), ALONG = RAY.clone().cross(ACROSS); let half = 0;
    function shade(x, z, D) {
      const h = Math.ceil(D * .86 / 8) * 8; if (h !== half) { half = h; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h * .9, bottom: -h * .9 }); sun.shadow.camera.updateProjectionMatrix(); }
      const px = h / 1024, a = Math.round((x * ACROSS.x + z * ACROSS.z) / px) * px, b = Math.round((x * ALONG.x + z * ALONG.z) / px) * px; sun.target.position.copy(ACROSS).multiplyScalar(a).addScaledVector(ALONG, b); sun.position.copy(sun.target.position).addScaledVector(RAY, 54 * TT.ROOM);
    }
    const city = v.city = TT.city(); s.add(city.group);
    const water = TT.water(), sea = v.sea = water.mesh; sea.position.y = -5.2; s.add(sea); v.marks = TT.marks(); s.add(v.marks.mesh);
    const blob = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: TT.softSpot(), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 8); blob.frustumCulled = false; blob.renderOrder = -1; s.add(blob); // the dark patch right under a car, and where it will land while it is in the air
    v.arena = new T.Group(); v.fx = new T.Group(); v.actors = new T.Group(); s.add(v.arena, v.fx, v.actors);

    // Dispose everything a match added, then rebuild.
    const clear = g => { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && !m.map.keep) m.map.dispose(); m.dispose(); }); }); while (g.children.length) g.remove(g.children[0]); };
    v.load = w => { v.stage = null; skids.clear(); // stage: another scene in front of the match (the home screen, title.js); it stands aside for every new match
      [v.arena, v.fx, v.actors].forEach(clear); v.w = w; v.round = 0;
      const side = t => (w.mode.teams && TT.TEAM ? Object.assign({}, t, { paint: { a: TT.COLORS.indexOf('#' + TT.TEAM[t.team].toString(16).padStart(6, '0')), b: 6, p: 0, f: t.paint ? t.paint.f : 1 } }) : t); // with sides, everyone wears their side's color and their own paint waits for the next solo game
      v.tubs = w.tubs.map(t => { const m = TT.makeTub(side(t)); m.scale.setScalar(TT.PHYS.size); m.rotation.order = 'YXZ'; v.actors.add(m); return m; }); // YXZ: the yaw is applied first, so the lean below is measured in the car's own frame
      deck(w); rails(w);
      const a = TT.views.arenas[w.arena.id], m = TT.views.modes[w.mode.id]; if (a && a.build) a.build(v, w); if (m && m.build) m.build(v, w);
    };
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), E = new T.Euler(), col = new T.Color();
    function deck(w) { // four boards per hatch, instanced
      const n = w.cells.size * 4, g = new T.BoxGeometry(C - .06, .35, C / 4 - .05), im = v.boards = new T.InstancedMesh(g, TT.mat(0xffffff), n);
      im.receiveShadow = true; im.castShadow = true; im.frustumCulled = false; v.cellList = [...w.cells.values()].map(c => ({ key: c.i + ',' + c.k, drop: 0 }));
      v.cellList.forEach((c, i) => { for (let b = 0; b < 4; b++) im.setColorAt(i * 4 + b, col.setHex(PAL.deck[(i * 7 + b * 5) % 3]).convertSRGBToLinear()); });
      v.arena.add(im);
    }
    function rails(w) {
      v.wallMeshes = []; if (TT.views.arenas[w.arena.id] && TT.views.arenas[w.arena.id].ownWalls) return;
      for (const s of w.walls) { const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1), m = new T.Mesh(L < .1 ? new T.CylinderGeometry(s.r, s.r, 1.4, 24) : new T.BoxGeometry(L + s.r, .28, s.r * 1.4), TT.mat(L < .1 ? PAL.coral : PAL.rail)); m.castShadow = true; v.arena.add(m); v.wallMeshes.push([s, m, L]); }
    }
    v.update = (w, dt) => {
      for (let i = 0; i < v.cellList.length; i++) {
        const q = v.cellList[i], c = w.cells.get(q.key); if (!c) continue; const h = w.arena.floor && c.state !== 'gone' ? w.arena.floor(w, c.x, c.z, c) : null;
        q.drop = c.state === 'gone' ? q.drop + dt : 0; const j = c.state === 'shake' ? Math.sin(w.t * 60 + i) * .07 : 0, y = (h ? h.h || 0 : 0) - .18 - q.drop * q.drop * 14;
        E.set(q.drop * 1.3, 0, q.drop * .9 + j * .5); Q.setFromEuler(E);
        for (let b = 0; b < 4; b++) { V.set(c.x + j, y - (c.state === 'shake' ? .12 : 0), c.z + (b - 1.5) * C / 4); v.boards.setMatrixAt(i * 4 + b, M.compose(V, Q, ONE)); }
        if (v.paintCell) v.paintCell(c, i, v.boards);
      }
      v.boards.instanceMatrix.needsUpdate = true; if (v.boards.instanceColor) v.boards.instanceColor.needsUpdate = !!v.paintCell;
      for (const [s, m, L] of v.wallMeshes) { m.position.set((s.x1 + s.x2) / 2, .7, (s.z1 + s.z2) / 2); m.rotation.y = -Math.atan2(s.z2 - s.z1, s.x2 - s.x1); }
      w.tubs.forEach((t, i) => { const m = v.tubs[i]; m.visible = t.state === 'drive' || t.state === 'fall'; const f = w.floorAt(t.x, t.z); m.position.set(t.x, t.y + (f ? f.h || 0 : 0), t.z); m.rotation.y = -t.a; const c = Math.cos(t.a), s = Math.sin(t.a), k = t.tilt || 0; m.rotation.z = -k * (c * t.tipX + s * t.tipZ); m.rotation.x = k * (-s * t.tipX + c * t.tipZ); if (m.userData.update) m.userData.update(t, w, dt); }); // the lean is the tilt about the axis pointing away from the deck
      for (const p of [TT.views.arenas[w.arena.id], TT.views.modes[w.mode.id], TT.views.items]) if (p && p.update) p.update(v, w, dt);
      under(w); glow(w, dt); wind(w, dt); skids.step(w, dt); city.step(still.matches ? 0 : dt); water.step(still.matches ? 0 : dt); camera(w, dt);
    };
    v.event = (w, e) => { skids.event(w, e); if (e.t === 'hit') v.shake = Math.min(.8, v.shake + e.power * .018); for (const p of [TT.views.arenas[w.arena.id], TT.views.modes[w.mode.id], TT.views.items]) if (p && p.event) p.event(v, w, e); };
    const skids = TT.skids(s);
    // Wind: streaks rush back past a car for exactly as long as its boost runs, and are gone a blink after it ends.
    const WN = 14, gust = new T.InstancedMesh(new T.BoxGeometry(1, .09, .2), new T.MeshBasicMaterial({ color: TT.col(0xffffff), transparent: true, opacity: .9, depthWrite: false, fog: false }), WN * 8), pose = new T.Object3D(), blow = Array(8).fill(0); let wt = 0;
    gust.frustumCulled = false; s.add(gust); v.blow = blow;
    function wind(w, dt) {
      wt += dt; let n = 0;
      w.tubs.forEach((t, i) => {
        const b = blow[i] = t.state === 'drive' && (t.boosting || t.turbo > 0) ? Math.min(1, blow[i] + dt * 14) : Math.max(0, blow[i] - dt * 9); if (b <= 0 || t.state !== 'drive') return;
        const c = Math.cos(t.a), q = Math.sin(t.a), base = v.tubs[i].position.y;
        for (let k = 0; k < WN; k++) {
          const lane = ((k * 5) % WN) / (WN - 1) * 2 - 1, p = still.matches ? .35 : (wt * (2.6 + (k * 7 % 5) * .28) + k * .618) % 1, len = (1.9 + (k * 3 % 4) * .7) * b * Math.sin(Math.PI * Math.min(1, p * 1.15 + .08)); if (len <= .02) continue;
          const back = (.4 - p * 5.6) * t.r - len / 2, side = lane * (1.3 - p * .3) * t.r;
          pose.position.set(t.x + c * back - q * side, base + .3 + (k % 3) * .5, t.z + q * back + c * side); pose.rotation.set(0, -t.a, 0); pose.scale.set(len, 1, 1); pose.updateMatrix(); gust.setMatrixAt(n++, pose.matrix);
        }
      });
      gust.count = n; gust.instanceMatrix.needsUpdate = true;
    }
    // Light the cars throw on the floor: headlights ahead, a pool of the car's own colour underneath, brighter as a drift stores up.
    const lit = (map, n) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }), n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.renderOrder = -1; s.add(m); return m; };
    const pool = lit(TT.lightSpot(), 8), beam = lit(TT.beams(), 8), hue = new T.Color(), STORE = TT.DRIFTCOL;
    function glow(w) {
      let n = 0; w.tubs.forEach((t, i) => {
        const f = t.state === 'drive' && w.floorAt(t.x, t.z); if (!f || t.y > 2.5) return; const c = Math.cos(t.a), q = Math.sin(t.a), y = (f.h || 0) + .03, k = TT.driftStage(t), far = Math.max(.3, 1 - t.y * .3), s0 = w.opts.seats[i];
        hue.copy(TT.col(k ? STORE[k] : w.mode.teams && TT.TEAM ? TT.TEAM[t.team] : PAL.seats[(s0 && s0.slot != null ? s0.slot : i) % 8])); if (!k && hue.r + hue.g + hue.b < .25) hue.setRGB(.1, .5, .55); // a black car glows teal
        pose.position.set(t.x, y, t.z); pose.rotation.set(0, -t.a, 0); pose.scale.set(5.6 * t.r, 1, 4.3 * t.r); pose.updateMatrix(); pool.setMatrixAt(n, pose.matrix); pool.setColorAt(n, hue.multiplyScalar(far * (k ? 1.05 : .62)));
        pose.position.set(t.x + c * 4.3 * t.r, y + .005, t.z + q * 4.3 * t.r); pose.scale.set(6.4 * t.r, 1, 4.4 * t.r); pose.updateMatrix(); beam.setMatrixAt(n, pose.matrix); beam.setColorAt(n, hue.setRGB(.5, .44, .32).multiplyScalar(far)); n++;
      });
      for (const m of [pool, beam]) { m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    }
    function under(w) { let n = 0; w.tubs.forEach(t => { const f = t.state === 'drive' && w.floorAt(t.x, t.z); if (!f) return; const k = 1 / (1 + Math.max(0, t.y) * .35) * t.r; pose.position.set(t.x, (f.h || 0) + .02, t.z); pose.rotation.set(0, -t.a, 0); pose.scale.set(4.1 * k, 1, 3.1 * k); pose.updateMatrix(); blob.setMatrixAt(n++, pose.matrix); }); blob.count = n; blob.instanceMatrix.needsUpdate = true; }
    // One camera, framed on the deck that is left: the map fills the screen, and as hatches fall it moves in.
    // For a fixed tilt the closest camera that keeps every point inside the frame has an exact answer, so nothing is guessed.
    const still = matchMedia('(prefers-reduced-motion: reduce)'), C2 = TT.CELL / 2;
    function outline(w) { // points that must stay in shot: the farthest deck in 16 directions, floor and car height
      const F = !(w.arena.plain && w.mode.openEdge) && w.arena.frame, at = []; if (F) for (const sx of [-1, 1]) for (const sz of [-1, 1]) at.push([sx * F.x, sz * F.z]);
      else {
        const best = Array(16).fill(-1e9); for (const c of w.cells.values()) if (c.state !== 'gone') for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q = c.x * Math.cos(a) + c.z * Math.sin(a); if (q > best[k]) { best[k] = q; at[k] = [c.x + Math.sign(Math.round(Math.cos(a) * 9)) * C2, c.z + Math.sign(Math.round(Math.sin(a) * 9)) * C2]; } }
        for (const t of w.tubs) if (t.state === 'drive') at.push([t.x, t.z]);
        if (w.m.nets) for (const q of w.m.nets) for (const s of [-1, 1]) at.push(q.ax === 'z' ? [q.x + s * q.w / 2, q.z + q.out * 2] : [q.x + q.out * 2, q.z + s * q.w / 2]);
      }
      return at.filter(Boolean);
    }
    function fit(pts, el) { // el: how steeply the camera looks down
      const s = Math.sin(el), c = Math.cos(el), ty = Math.tan(v.cam.fov * Math.PI / 360), tx = ty * v.cam.aspect * .965, up = ty * .8, dn = ty * .95; // room for the clock above
      let a = -1e9, b = 1e9, e = -1e9, f = 1e9; // camera axes: x right, u up the screen, d away from the camera
      for (const [x, z] of pts) for (const y of [0, 1.9]) { const u = y * c - z * s, d = -y * s - z * c; a = Math.max(a, x - tx * d); b = Math.min(b, x + tx * d); e = Math.max(e, u - up * d); f = Math.min(f, u + dn * d); }
      const dw = (a - b) / (2 * tx), dh = (e - f) / (up + dn), D = Math.max(20, dw, dh); return { dw, dh, D, a, b, e, f, tx, up, dn, x: (a + b) / 2, u: (e - up * D + f + dn * D) / 2, s, c };
    }
    // Knockout games, two cars left: move in on the pair, closer as they close in and back out as they part. Never wider than the whole map.
    const NEAR = 48; // closest the camera gets
    function duel(w, all) {
      if (still.matches || !(w.mode.last || w.mode.lives) || w.mode.wide || w.phase === 'count') return null;
      const left = w.tubs.filter(t => t.state !== 'out'); if (!left.length || left.length > 2 || left.some(t => t.state === 'wait')) return null; // someone is coming back: show the map
      const gap = left[1] ? Math.hypot(left[0].x - left[1].x, left[0].z - left[1].z) : 0, ROOM = 5 + gap * .32; // floor kept in view round each car
      const at = []; for (const t of left) { for (const [x, z] of [[-ROOM, 0], [ROOM, 0], [0, -ROOM], [0, ROOM]]) at.push([t.x + x, t.z + z]); for (const p of w.props || []) if (p.kind === 'saw' && Math.hypot(p.x - t.x, p.z - t.z) < 9) at.push([p.x, p.z]); }
      const q = fit(at, v.tilt), D = Math.max(q.dw, q.dh, NEAR + gap * .6); if (D >= all.D) return null;
      const g = TT.clamp((D / all.D - .8) / .2, 0, 1), u = (q.e - q.up * D + q.f + q.dn * D) / 2; // the last fifth slides over to the full shot, so nothing jumps
      return { x: q.x + (all.x - q.x) * g, u: u + (all.u - u) * g, D, cars: fit(left.map(t => [t.x, t.z]).flatMap(([x, z]) => [[x - 2.8, z - 2.8], [x + 2.8, z + 2.8]]), v.tilt) };
    }
    // Someone at the wheel: move in on the people playing and whatever they are after, so the cars are easy to follow and the map runs on a little past the edge of the screen.
    const CLOSE = .6, held = []; // closest, as a share of the whole-map shot, whatever TT.ROOM is: tied to the map's size it zoomed in further on bigger maps, and the cars looked as big as ever; held: seconds each car has been driven without a jump
    function after(w) { // what everyone is chasing in this game
      const m = w.m, l = [m.puck, m.ball, m.spot, m.hole, m.cup, w.mode.id === 'hill' && m, m.gull && { x: m.gull.mx, z: m.gull.mz }], f = m.flags || []; for (const q of f) { l.push(q); if (q.by >= 0) l.push(...f.filter(o => o.team === w.tubs[q.by].team).map(o => ({ x: o.bx, z: o.bz }))); }
      for (const p of w.props) if (p.gives === 'magnet' && !p.dead) l.push(p); // a magnet is worth racing for, so it is always in the shot
      return l.filter(p => p && isFinite(p.x) && isFinite(p.z)).map(p => [p.x, p.z]);
    }
    function pack(w, all) {
      if (still.matches || w.mode.wide || w.phase !== 'play') return null; const us = w.tubs.filter(t => (t.bot == null || t.lost) && t.state === 'drive'); if (!us.length) return null;
      const box = (x, z, a, b) => [[x - a, z - b], [x + a, z + b]], at = us.flatMap(t => box(t.x + t.vx * .3, t.z + t.vz * .3, 9.5, 6.5)); for (const q of (w.arena.plain || {}).tunnels || []) for (const t of us) for (const [a, b, c, d] of [q, [q[2], q[3], q[0], q[1]]]) if (Math.hypot(t.x - a, t.z - b) < 10 * TT.ROOM) at.push(...box(c, d, 3, 3)); // about to go through: the way out comes into view first
      for (const [x, z] of after(w)) at.push(...box(x, z, 4, 3.5));
      const q = fit(at, v.tilt), D = Math.max(q.dw, q.dh, all.D * CLOSE); if (D >= all.D) return null; const g = TT.clamp((D / all.D - .85) / .15, 0, 1), u = (q.e - q.up * D + q.f + q.dn * D) / 2, X = all.tx * (all.D - D), mid = all.u + (all.up - all.dn) * (all.D - D) / 2, Y = (all.up + all.dn) * (all.D - D) / 2;
      const c = us.filter(t => held[t.id] > .7); return { x: TT.clamp(q.x + (all.x - q.x) * g, all.x - X, all.x + X), u: TT.clamp(u + (all.u - u) * g, mid - Y, mid + Y), D, soft: true, cars: c.length ? fit(c.flatMap(t => box(t.x, t.z, 2.8, 2.8)), v.tilt) : null };
    }
    function camera(w, dt) {
      const pts = outline(w); if (!pts.length) return;
      if (v.tiltFor !== w || v.tiltAsp !== v.cam.aspect) { v.tiltFor = w; v.tiltAsp = v.cam.aspect; v.tilt = .8; for (let el = .8; el <= 1.13; el += .03) { const q = fit(pts, el); if (q.dh > q.dw) break; v.tilt = el; } v.now = null; } // wide maps are seen from higher up, so they fill the height too
      w.tubs.forEach((t, i) => { const h = held[i], ok = h && t.state === 'drive' && Math.hypot(t.x - (t.camx == null ? t.x : t.camx), t.z - (t.camz == null ? t.z : t.camz)) < 5; held[i] = ok ? h + dt : 1e-6; t.camx = t.x; t.camz = t.z; });
      const q = fit(pts, v.tilt), z2 = duel(w, q) || pack(w, q), o = z2 || q, n = v.now || (v.now = { x: q.x, u: q.u, D: q.D }), ease = r => 1 - Math.exp(-dt * r), k = ease(z2 ? (z2.soft ? 3 : 4) : 2.2);
      const top = 72 * TT.ROOM * dt, go = d => TT.clamp(d, -top, top); n.x += go((o.x - n.x) * k); n.u += go((o.u - n.u) * k); n.D += go((o.D - n.D) * ease(z2 && o.D > n.D ? 6 : z2 && z2.soft ? 1.1 : 2.2)); // out quicker than in
      if (z2 && z2.cars) { const h = z2.cars; n.D = Math.max(n.D, Math.min(n.D + 60 * TT.ROOM * dt, Math.max(h.dw, h.dh))); n.x += go(TT.clamp(n.x, h.a - h.tx * n.D, h.b + h.tx * n.D) - n.x); n.u += go(TT.clamp(n.u, h.e - h.up * n.D, h.f + h.dn * n.D) - n.u); } // both cars stay in shot, whatever the easing says
      v.close = z2 ? n.D / q.D : 1;
      v.shake *= Math.exp(-dt * 7); const j = still.matches ? 0 : v.shake * v.close, jx = (Math.random() - .5) * j, jz = (Math.random() - .5) * j;
      // back from camera axes to the world: up = (0, c, -s), away = (0, -s, -c)
      const y = n.u * q.c + n.D * q.s, z = -n.u * q.s + n.D * q.c; v.cam.position.set(n.x + jx, y, z + jz); v.cam.lookAt(n.x + jx, y - q.s, z + jz - q.c); shade(n.x, z - y * q.c / q.s, n.D);
    }
    v.resize = () => { const W = canvas.clientWidth, H = canvas.clientHeight; r.setPixelRatio(ratio(W, H)); r.setSize(W, H, false); const F = H * (1 - v.foot); const w0 = W * (1 - v.room); v.cam.aspect = w0 / Math.max(1, F); v.cam.setViewOffset(w0, F, -W * v.room, 0, W, H); };
    v.leave = (room, foot) => { foot = foot == null ? .11 : foot; if (room === v.room && foot === v.foot) return; v.room = room; v.foot = foot; v.resize(); }; // room: share of the width on the left kept clear for a menu
    addEventListener('resize', v.resize); v.resize();
    v.render = () => { if (v.stage) return v.stage.draw(r); v.marks.draw(r); r.render(s, v.cam); TT.keepPrograms(r); };
    v.sharp = k => { sharp = k; v.resize(); };
    v.project = (x, y, z) => { V.set(x, y, z).project(v.cam); return { x: (V.x + 1) / 2 * canvas.clientWidth, y: (1 - V.y) / 2 * canvas.clientHeight }; };
    return v;
  };
})();
