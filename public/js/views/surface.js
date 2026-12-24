// What things are made of, all drawn here in code: floor textures, a sky for shiny things to mirror, water, tyre marks and the soft shade where cars and walls meet the floor.
//   TT.surface(kind) -> texture, light grey so a floor's own colour shows through; kinds are the keys of MAKE
//   TT.water(v)      -> { mesh, step(dt) }      TT.marks(v) -> { mesh, step(w, dt), draw(renderer), clear() }
// Textures marked keep are shared by every match, so clearing a match leaves them alone.
(function () {
  const TT = window.TT, T = window.THREE, PI = Math.PI, made = {}, N = 512, U = 16; // a tile is N pixels and covers U floor units
  const roll = s => () => (s = s * 16807 % 2147483647) / 2147483647, grey = (v, a) => `rgba(${v},${v},${v},${a == null ? 1 : a})`;
  const wrap = (x, X, Y, r, f) => { for (const a of [0, -N, N]) for (const b of [0, -N, N]) if (X + a > -r && X + a < N + r && Y + b > -r && Y + b < N + r) f(X + a, Y + b); }; // drawn again over each edge, so the tile has no seam
  const speck = (x, r, n, lo, hi, a, s) => { for (let i = 0; i < n; i++) { x.fillStyle = grey(lo + r() * (hi - lo) | 0, a); const q = s * (.5 + r()); x.fillRect(r() * N, r() * N, q, q); } };
  const blot = (x, r, n, size, v, a) => { for (let i = 0; i < n; i++) { const q = size * (.5 + r()), X = r() * N, Y = r() * N, c = r() < .5 ? v[0] : v[1]; wrap(x, X, Y, q, (A, B) => { const g = x.createRadialGradient(A, B, 0, A, B, q); g.addColorStop(0, grey(c, a)); g.addColorStop(1, grey(c, 0)); x.fillStyle = g; x.fillRect(A - q, B - q, q * 2, q * 2); }); } };
  const base = (x, v) => { x.fillStyle = grey(v); x.fillRect(0, 0, N, N); };
  const MAKE = {
    concrete(x, r) { base(x, 232); blot(x, r, 46, 90, [205, 252], .3); speck(x, r, 9000, 190, 255, .35, 1.6); for (let i = 0; i < 9; i++) { x.strokeStyle = grey(176, .5); x.lineWidth = 1; x.beginPath(); let a = r() * N, b = r() * N, d = r() * 6.3; x.moveTo(a, b); for (let k = 0; k < 9; k++) { d += (r() - .5) * 1.3; a += Math.cos(d) * 11; b += Math.sin(d) * 11; x.lineTo(a, b); } x.stroke(); } },
    wood(x, r) {
      const n = 10, h = N / n; for (let i = 0; i < n; i++) { const cut = r() * N; for (let k = 0; k < 2; k++) {
        const v = 212 + r() * 36, a = cut + k * N / 2; x.save(); x.beginPath(); x.rect(0, i * h, N, h); x.clip(); for (const o of [0, -N, N]) { x.fillStyle = grey(v | 0); x.fillRect(a + o, i * h, N / 2, h); for (let j = 0; j < 7; j++) { x.strokeStyle = grey(150 + r() * 40 | 0, .3); x.lineWidth = .8 + r() * 1.2; const y = (i + r()) * h, b = (r() - .5) * 9; x.beginPath(); x.moveTo(a + o, y); x.bezierCurveTo(a + o + 80, y + b, a + o + 170, y - b, a + o + N / 2, y); x.stroke(); } x.fillStyle = grey(96, .75); x.fillRect(a + o - 1, i * h, 2.2, h); for (const d of [7, -9]) for (const e of [.25, .75]) { x.fillStyle = grey(110, .8); x.beginPath(); x.arc(a + o + d, (i + e) * h, 1.7, 0, 7); x.fill(); } } x.restore(); }
        x.fillStyle = grey(84, .8); x.fillRect(0, i * h - 1.2, N, 2.4); }
    },
    rubber(x, r) { base(x, 222); speck(x, r, 15000, 150, 255, .55, 3); blot(x, r, 14, 120, [200, 250], .18); },
    turf(x, r) { base(x, 214); for (let i = 0; i < 4; i += 2) { x.fillStyle = grey(255, .16); x.fillRect(i * N / 4, 0, N / 4, N); } for (let i = 0; i < 15000; i++) { x.strokeStyle = grey(r() < .5 ? 168 : 252, .32); x.lineWidth = 1; const X = r() * N, Y = r() * N, a = r() * 6.3; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * 5, Y + Math.sin(a) * 5); x.stroke(); } },
    metal(x, r) { base(x, 214); for (let i = 0; i < 700; i++) { x.fillStyle = grey(r() < .5 ? 180 : 250, .12); x.fillRect(0, r() * N, N, 1); } const n = 16, s = N / n; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { x.save(); x.translate((i + .5) * s, (k + .5) * s); x.rotate((i + k) % 2 ? PI / 4 : -PI / 4); x.fillStyle = grey(140, .55); x.beginPath(); x.ellipse(1, 1.6, s * .34, s * .1, 0, 0, 7); x.fill(); x.fillStyle = grey(255, .8); x.beginPath(); x.ellipse(0, 0, s * .33, s * .085, 0, 0, 7); x.fill(); x.restore(); } },
    tile(x, r) { base(x, 164); const n = 8, s = N / n; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { x.fillStyle = grey(222 + r() * 30 | 0); x.beginPath(); const a = i * s + 1.6, b = k * s + 1.6, q = s - 3.2, c = 4; x.moveTo(a + c, b); x.arcTo(a + q, b, a + q, b + q, c); x.arcTo(a + q, b + q, a, b + q, c); x.arcTo(a, b + q, a, b, c); x.arcTo(a, b, a + q, b, c); x.fill(); } blot(x, r, 16, 70, [210, 255], .16); },
    terrazzo(x, r) { base(x, 238); for (let i = 0; i < 1100; i++) { const X = r() * N, Y = r() * N, q = 2 + r() * 6, v = [130, 172, 205, 255][r() * 4 | 0], p = Array.from({ length: 6 }, (_, k) => [Math.cos(k * 1.05) * q * (.6 + r() * .5), Math.sin(k * 1.05) * q * (.6 + r() * .5)]); x.fillStyle = grey(v, .6); wrap(x, X, Y, 9, (A, B) => { x.beginPath(); for (const c of p) x.lineTo(A + c[0], B + c[1]); x.fill(); }); } },
    asphalt(x, r) { base(x, 208); speck(x, r, 26000, 120, 255, .4, 2.2); blot(x, r, 18, 100, [180, 240], .2); },
    sand(x, r) { base(x, 228); for (let i = 0; i < 26; i++) { x.strokeStyle = grey(i % 2 ? 252 : 196, .4); x.lineWidth = 5; x.beginPath(); const y = i * N / 26; for (let k = 0; k <= N; k += 8) x.lineTo(k, y + Math.sin(k / N * PI * 4 + i * .7) * 5 + Math.sin(k / N * PI * 10) * 2); x.stroke(); } speck(x, r, 16000, 170, 255, .4, 1.5); },
    ice(x, r) { base(x, 240); blot(x, r, 24, 110, [224, 255], .35); x.lineCap = 'round'; for (let i = 0; i < 230; i++) { x.strokeStyle = grey(r() < .6 ? 255 : 196, .5); x.lineWidth = .6 + r() * 1.1; const X = r() * N, Y = r() * N, q = 20 + r() * 90, a = r() * 6.3; wrap(x, X, Y, q + 2, (A, B) => { x.beginPath(); x.arc(A, B, q, a, a + .3 + r() * .7); x.stroke(); }); } }
  };
  TT.surface = kind => {
    if (made[kind]) return made[kind]; const c = document.createElement('canvas'); c.width = c.height = N; const f = MAKE[kind] || MAKE.concrete; f(c.getContext('2d'), roll(kind.length * 977 + kind.charCodeAt(0)));
    const t = made[kind] = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / U, 1 / U); t.keep = true; return t;
  };
  // How each floor takes the light.
  TT.SHEEN = { concrete: { roughness: .8 }, wood: { roughness: .45 }, rubber: { roughness: .9 }, turf: { roughness: 1 }, metal: { roughness: .4 }, tile: { roughness: .3 }, terrazzo: { roughness: .35 }, asphalt: { roughness: .95 }, sand: { roughness: 1 }, ice: { roughness: .1 } };

  // Night over the bay as a shiny thing sees it: two long floodlights overhead, and a line of coloured signs where the city meets the water.
  const NEON = TT.NEON = ['#ffb43a', '#ff5a3c', '#ff4fa0', '#38e0c8', '#f7f3e2', '#8df06a'];
  let sky = null; TT.skyBox = () => {
    if (sky) return sky; const S = 128, r = roll(77), face = k => {
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
      if (k === 2) { x.fillStyle = '#26373b'; x.fillRect(0, 0, S, S); for (const y of [34, 80]) { const g = x.createLinearGradient(0, y - 13, 0, y + 13); g.addColorStop(0, 'rgba(255,250,235,0)'); g.addColorStop(.35, '#fffaf0'); g.addColorStop(.65, '#fffaf0'); g.addColorStop(1, 'rgba(255,250,235,0)'); x.fillStyle = g; x.fillRect(10, y - 13, S - 20, 26); } return c; }
      if (k === 3) { x.fillStyle = '#15282b'; x.fillRect(0, 0, S, S); return c; }
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#26373b'); g.addColorStop(.36, '#33474a'); g.addColorStop(.5, '#6b5c48'); g.addColorStop(.54, '#16282b'); g.addColorStop(1, '#122224'); x.fillStyle = g; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 15; i++) { x.fillStyle = NEON[r() * 6 | 0]; x.globalAlpha = .85; x.fillRect(r() * S, S * (.33 + r() * .14), 3 + r() * 9, 3 + r() * 11); } x.globalAlpha = 1; return c;
    };
    sky = new T.CubeTexture([0, 1, 2, 3, 4, 5].map(face)); sky.encoding = T.sRGBEncoding; sky.needsUpdate = true; sky.keep = true; return sky;
  };

  // ---------- the city: blocks along the far shore, windows lit, signs in the colours the water carries ----------
  TT.city = () => {
    const G = new T.Group(), r = roll(915), S = 512, art = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.keep = true; t.anisotropy = 4; return t; };
    const rooms = art(S, S, x => { x.fillStyle = '#131b1c'; x.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) for (let k = 0; k < 20; k++) { const a = r(); x.fillStyle = a < .34 ? '#ffd48a' : a < .44 ? '#fff4dc' : a < .5 ? '#a9e8dc' : '#1e2a2b'; x.fillRect(i * 32 + 6, k * 25.6 + 6, 20, 13); } }); rooms.wrapS = rooms.wrapT = T.RepeatWrapping;
    const walls = new T.MeshBasicMaterial({ map: rooms }), roof = new T.MeshPhongMaterial({ color: TT.col(0x2b3638) }), blocks = [];
    for (let x = -88; x <= 88;) { const w = 7 + r() * 8, d = 8 + r() * 6, h = 5 + r() * 11; blocks.push([x + w / 2, -46 - d / 2 - r() * 3, w, d, h]); x += w + (r() < .25 ? 3.4 : .5); }
    for (const s of [-1, 1]) for (let z = -42; z < 34;) { const w = 7 + r() * 6, d = 8 + r() * 6; blocks.push([s * (59 + w / 2 + r() * 3), z + d / 2, w, d, 4 + r() * 8]); z += d + (r() < .3 ? 3 : .5); }
    for (const [x, z, w, d, h] of blocks) { const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv; for (let i = 0; i < 24; i++) { const side = i < 8 ? d : w; if (i < 8 || i > 15) uv.setXY(i, Math.round(side / 1.3) / 16 * uv.getX(i) + (x & 7) / 16, Math.round(h / 1.1) / 20 * uv.getY(i) + (z & 7) / 20); } const m = new T.Mesh(g, [walls, walls, roof, roof, walls, walls]); m.position.set(x, h / 2 - 5.2, z); G.add(m); }
    // Signs a real street would have: noodles, karaoke, coffee, hotel, parking, sake, sushi, open all hours.
    const say = ['\u30e9\u30fc\u30e1\u30f3', '\u30ab\u30e9\u30aa\u30b1', '\u55ab\u8336', '\u30db\u30c6\u30eb', '\u99d0\u8eca\u5834', '\u9152', '\u5bff\u53f8', '24\u6642\u9593'], signs = say.map((q, i) => { const l = [...q], c = NEON[i % 6]; return [l.length, new T.MeshBasicMaterial({ map: art(64, 64 * l.length + 12, x => { x.fillStyle = i % 3 ? '#0f1718' : c; x.fillRect(0, 0, 64, 999); x.strokeStyle = c; x.lineWidth = 5; x.strokeRect(4, 4, 56, 64 * l.length + 4); x.fillStyle = i % 3 ? c : '#14201f'; x.font = '700 46px "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; l.forEach((q, k) => x.fillText(q, 32, 64 * k + 40)); }) })]; });
    blocks.forEach(([x, z, w, d, h], i) => { const [n, mat] = signs[i * 5 % 8], tall = Math.min(h * .86, n * 1.7), front = Math.abs(x) < 60 && z < -44, m = new T.Mesh(new T.PlaneGeometry(tall / n * .94, tall), mat); if (front) m.position.set(x + (r() - .5) * w * .6, -5.2 + tall / 2 + h * .1, z + d / 2 + .15); else { m.position.set(x - Math.sign(x) * (w / 2 + .15), -5.2 + tall / 2 + h * .1, z + (r() - .5) * d * .5); m.rotation.y = -Math.sign(x) * PI / 2; } G.add(m); });
    // a road along the shore with traffic on it: white lights one way, red the other
    const N = 40, cars = new T.InstancedMesh(new T.BoxGeometry(1.1, .3, .4), new T.MeshBasicMaterial({ color: 0xffffff }), N), at = Array.from({ length: N }, (_, i) => [r() * 190 - 95, i % 2, 7 + r() * 5]), M = new T.Matrix4(), road = new T.Mesh(new T.BoxGeometry(200, .8, 5), roof); cars.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); cars.frustumCulled = false;
    at.forEach((q, i) => cars.setColorAt(i, TT.col(q[1] ? 0xff3a24 : 0xfff0cc))); road.position.set(0, -4.4, -42.6); G.add(road, cars);
    const step = dt => { at.forEach((q, i) => { q[0] += (q[1] ? 1 : -1) * q[2] * dt; if (q[0] > 95) q[0] = -95; if (q[0] < -95) q[0] = 95; cars.setMatrixAt(i, M.makeTranslation(q[0], -3.8, q[1] ? -43.7 : -41.5)); }); cars.instanceMatrix.needsUpdate = true; }; step(0);
    G.scale.setScalar(TT.ROOM); G.position.y = -5.2 * (1 - TT.ROOM); // the city keeps its place round the bigger maps, standing on the same water
    return { group: G, step };
  };
  // the colours of the shore, as the water smears them: one strip, read across
  function shore() { const c = document.createElement('canvas'), r = roll(33); c.width = 512; c.height = 1; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 1); for (let i = 0; i < 46; i++) { const w = 4 + r() * 12, X = r() * 512, g = x.createLinearGradient(X - w, 0, X + w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, NEON[r() * 6 | 0]); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - w, 0, w * 2, 1); } const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.keep = true; return t; }

  // ---------- water: two sheets of ripples sliding over each other ----------
  function ripples() {
    const n = 256, r = roll(41), wv = Array.from({ length: 26 }, (_, i) => { const k = 1 + (i / 26) * 9, a = r() * 6.3; return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.3, 1 / (1 + k * .75)]; }), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [a, b, p, m] of wv) s += (1 - Math.abs(Math.sin((a * x + b * y) / n * PI + p)) * 2) * m; h[y * n + x] = s; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (a, b) => h[((b + n) % n) * n + (a + n) % n], i = (y * n + x) * 4; d[i] = TT.clamp(128 + (at(x - 1, y) - at(x + 1, y)) * 210, 0, 255); d[i + 1] = TT.clamp(128 + (at(x, y - 1) - at(x, y + 1)) * 210, 0, 255); d[i + 2] = TT.clamp(128 + at(x, y) * 34, 0, 255); d[i + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  TT.water = () => {
    const time = { value: 0 }, map = { value: ripples() }, lamps = { value: shore() }, m = new T.MeshPhongMaterial({ color: TT.col(0x0f3a40), specular: new T.Color(.004, .005, .005), shininess: 60 });
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uN = map; s.uniforms.uS = lamps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT; uniform sampler2D uN, uS; uniform mat3 normalMatrix;')
        .replace('#include <normal_fragment_maps>', 'vec3 r1 = texture2D(uN, vP * .045 + uT * vec2(.011, .007)).xyz, r2 = texture2D(uN, vP * .021 - uT * vec2(.006, .009)).xyz; vec2 tilt = (r1.xy + r2.xy - 1.004) * .42; normal = normalize(normalMatrix * vec3(tilt, 1.)); float crest = r1.z * .5 + r2.z * .5; diffuseColor.rgb = mix(diffuseColor.rgb * .66, diffuseColor.rgb * 1.5 + vec3(.0, .03, .025), smoothstep(.36, .68, crest)); vec3 sign = texture2D(uS, vec2(vP.x * .0085 + tilt.x * .055, .5)).rgb; totalEmissiveRadiance += sign * sign * smoothstep(-34., 52., vP.y) * smoothstep(.28, .62, crest) * 1.15;');
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(760, 760), m); mesh.rotation.x = -PI / 2; mesh.receiveShadow = true; return { mesh, step(dt) { time.value += dt; } };
  };

  // ---------- tyre marks: drawn once into a picture of the floor, which slowly wears clean ----------
  TT.marks = () => {
    const W = 80 * TT.ROOM, H = 47 * TT.ROOM, rt = new T.WebGLRenderTarget(2048, 1204, { depthBuffer: false, stencilBuffer: false }), cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1), s = new T.Scene(), fade = new T.Scene(), MAX = 48;
    const q = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .2, depthTest: false, depthWrite: false }), MAX); q.frustumCulled = false; q.count = 0; s.add(q);
    fade.add(new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .955, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.SrcAlphaFactor })));
    const mesh = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: rt.texture, color: 0x000000, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); mesh.rotation.x = -PI / 2; mesh.position.y = .008; mesh.renderOrder = -1; mesh.visible = false;
    const o = new T.Object3D(); let was = [], n = 0, wipe = true, t = 0, worn = false;
    return { mesh, clear() { wipe = true; was = []; }, 
      step(w, dt) {
        t += dt; if (t > .8) { t = 0; worn = true; }
        w.tubs.forEach((c, i) => {
          const a = Math.cos(c.a), b = Math.sin(c.a), slip = Math.abs(-c.vx * b + c.vz * a), on = c.state === 'drive' && c.y < .05 && (slip > 4.5 || c.boosting && Math.hypot(c.vx, c.vz) < 13 || c.stun > .25), at = [-1, 1].map(k => [c.x - a * .85 * c.r - b * k * .62 * c.r, c.z - b * .85 * c.r + a * k * .62 * c.r]), old = was[i];
          if (on && old && old.on) for (let k = 0; k < 2; k++) { const dx = at[k][0] - old.at[k][0], dz = at[k][1] - old.at[k][1], d = Math.hypot(dx, dz); if (d < .02 || d > 3 || n >= MAX) continue; o.position.set((at[k][0] + old.at[k][0]) / 2, -(at[k][1] + old.at[k][1]) / 2, 0); o.rotation.z = -Math.atan2(dz, dx); o.scale.set(d + .05, .3, 1); o.updateMatrix(); q.setMatrixAt(n++, o.matrix); }
          was[i] = { on, at };
        });
      },
      draw(r) {
        if (!n && !worn && !wipe) return; const auto = r.autoClear; r.setRenderTarget(rt); if (wipe) { r.setClearColor(0x000000, 0); r.clear(); wipe = false; } r.autoClear = false; if (worn) { r.render(fade, cam); worn = false; }
        if (n) { q.count = n; q.instanceMatrix.needsUpdate = true; r.render(s, cam); n = 0; } r.autoClear = auto; r.setRenderTarget(null);
      } };
  };
  let spot = null, cone = null; TT.lightSpot = () => { if (spot) return spot; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.35, .72], [.6, .3], [.82, .07], [1, 0]].forEach(([a, b]) => g.addColorStop(a, `rgba(255,255,255,${b})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); spot = new T.CanvasTexture(c); spot.keep = true; return spot; };
  // two headlights on the road: narrow at the car, wide and faint further off
  TT.beams = () => { if (cone) return cone; const W = 128, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H); for (let i = 0; i < W; i++) for (let k = 0; k < H; k++) { const u = i / W, v = (k + .5) / H - .5; let a = 0; for (const s of [-1, 1]) { const w = .05 + u * .16, d = (v - s * (.1 + u * .08)) / w; a += Math.exp(-d * d) * .6; } a *= Math.min(1, u * 9) * Math.pow(1 - u, 1.5); const o = (k * W + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = Math.min(1, a) * 255; } x.putImageData(im, 0, 0); cone = new T.CanvasTexture(c); cone.keep = true; return cone; };
  let puff = null; TT.softSpot = () => { if (puff) return puff; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, .95], [.45, .8], [.7, .38], [.88, .09], [1, 0]].forEach(([a, b]) => g.addColorStop(a, `rgba(0,0,0,${b})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); puff = new T.CanvasTexture(c); puff.keep = true; return puff; };
})();
