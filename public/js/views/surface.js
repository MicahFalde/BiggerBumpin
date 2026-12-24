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

  // The sky as a shiny thing sees it: bright overhead, two white clouds for highlights, a pale skyline and the sea underneath.
  let sky = null; TT.skyBox = () => {
    if (sky) return sky; const S = 64, face = k => {
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
      if (k === 2) { x.fillStyle = '#8cc4dc'; x.fillRect(0, 0, S, S); for (const [a, b, q] of [[20, 18, 20], [34, 22, 16], [44, 44, 15]]) { const g = x.createRadialGradient(a, b, 1, a, b, q); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); } return c; }
      if (k === 3) { x.fillStyle = '#1d6b74'; x.fillRect(0, 0, S, S); return c; }
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#8cc4dc'); g.addColorStop(.46, '#e3f3f1'); g.addColorStop(.5, '#5e8f8e'); g.addColorStop(.62, '#2a7f86'); g.addColorStop(1, '#1d6b74'); x.fillStyle = g; x.fillRect(0, 0, S, S); return c;
    };
    sky = new T.CubeTexture([0, 1, 2, 3, 4, 5].map(face)); sky.encoding = T.sRGBEncoding; sky.needsUpdate = true; sky.keep = true; return sky;
  };

  // ---------- water: two sheets of ripples sliding over each other ----------
  function ripples() {
    const n = 256, r = roll(41), wv = Array.from({ length: 26 }, (_, i) => { const k = 1 + (i / 26) * 9, a = r() * 6.3; return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.3, 1 / (1 + k * .75)]; }), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [a, b, p, m] of wv) s += (1 - Math.abs(Math.sin((a * x + b * y) / n * PI + p)) * 2) * m; h[y * n + x] = s; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (a, b) => h[((b + n) % n) * n + (a + n) % n], i = (y * n + x) * 4; d[i] = TT.clamp(128 + (at(x - 1, y) - at(x + 1, y)) * 210, 0, 255); d[i + 1] = TT.clamp(128 + (at(x, y - 1) - at(x, y + 1)) * 210, 0, 255); d[i + 2] = TT.clamp(128 + at(x, y) * 34, 0, 255); d[i + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  TT.water = () => {
    const time = { value: 0 }, map = { value: ripples() }, m = new T.MeshPhongMaterial({ color: TT.col(0x177f8c), specular: new T.Color(.09, .09, .08), shininess: 40, envMap: TT.skyBox(), reflectivity: .07, combine: T.MixOperation });
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uN = map; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT; uniform sampler2D uN; uniform mat3 normalMatrix;')
        .replace('#include <normal_fragment_maps>', 'vec3 r1 = texture2D(uN, vP * .045 + uT * vec2(.011, .007)).xyz, r2 = texture2D(uN, vP * .021 - uT * vec2(.006, .009)).xyz; vec2 tilt = (r1.xy + r2.xy - 1.004) * .42; normal = normalize(normalMatrix * vec3(tilt, 1.)); float crest = r1.z * .5 + r2.z * .5; diffuseColor.rgb = mix(diffuseColor.rgb * .66, diffuseColor.rgb * 1.5 + vec3(.0, .03, .025), smoothstep(.36, .68, crest));');
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(420, 420), m); mesh.rotation.x = -PI / 2; mesh.receiveShadow = true; return { mesh, step(dt) { time.value += dt; } };
  };

  // ---------- tyre marks: drawn once into a picture of the floor, which slowly wears clean ----------
  TT.marks = () => {
    const W = 80, H = 47, rt = new T.WebGLRenderTarget(1600, 940, { depthBuffer: false, stencilBuffer: false }), cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1), s = new T.Scene(), fade = new T.Scene(), MAX = 48;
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
  let puff = null; TT.softSpot = () => { if (puff) return puff; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, .95], [.45, .8], [.7, .38], [.88, .09], [1, 0]].forEach(([a, b]) => g.addColorStop(a, `rgba(0,0,0,${b})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); puff = new T.CanvasTexture(c); puff.keep = true; return puff; };
})();
