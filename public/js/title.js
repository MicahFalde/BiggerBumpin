// The home screen: the game's own cars parked nose out on a wet rooftop deck at night, the name standing behind them as a lit rooftop sign, the city and its traffic across the bay.
//   TT.title.on(view) / TT.title.off(view)   show it, or hand the screen back to the match behind the menus. v.load turns it off as well.
//   TT.letters(word) -> SVG                  the same drawn alphabet as the sign, for the menu words: no font file is needed.
// It is a scene and a camera of its own, built once and kept, so nothing about a match has to be changed or put back.
(function () {
  const TT = window.TT, T = window.THREE, PI = Math.PI, still = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- the lettering: every letter is a few strokes of one wide pen ----------
  // A stroke is a list of corners [x, y, r]: r rounds the corner off. y is up from the baseline. A fourth list item 'o' closes it.
  const PEN = 15, LO = 7.5, MID = 35, XH = 62.5, CAP = 92.5, DROP = -21, R = 17, W = 34, WIDE = 1.5, LEAN = .16, GAP = 9.5;
  const bowl = (w = W) => ({ o: 1, p: [[0, LO, R], [w, LO, R], [w, XH, R], [0, XH, R]] }), stem = (x, a, b) => ({ p: [[x, a], [x, b]] }), hook = { p: [[W, 70], [W, DROP, R], [3, DROP]] };
  const GLYPH = {
    B: { w: 38, s: [{ p: [[0, 50], [0, CAP], [34, CAP, 15], [34, 50, 15], [0, 50]] }, { p: [[0, 50], [38, 50, 15], [38, LO, 15], [0, LO], [0, 58]] }] },
    P: { w: 37, s: [stem(0, 0, CAP), { p: [[0, 84], [0, CAP], [37, CAP, 16], [37, 38, 16], [0, 38]] }] },
    S: { w: 38, s: [{ p: [[36, CAP], [0, CAP, 16], [0, 50, 16], [38, 50, 16], [38, LO, 16], [0, LO]] }] },
    a: { w: W, s: [{ o: 1, p: [[0, LO, R], [W, LO], [W, XH], [0, XH, R]] }, stem(W, 0, 70)] },
    e: { w: W, s: [{ p: [[0, MID], [W, MID], [W, XH, R], [0, XH, R], [0, LO, R], [W - 1, LO]] }] },
    g: { w: W, s: [{ o: 1, p: [[0, LO, R], [W, LO], [W, XH], [0, XH, R]] }, hook] },
    i: { w: 0, s: [stem(0, 0, 70), Object.assign(stem(0, 82, 100), { dot: 1 })] },
    m: { w: 56, s: [stem(0, 0, 70), { p: [[0, XH], [28, XH, R], [28, 0]] }, { p: [[24, XH], [56, XH, R], [56, 0]] }] },
    n: { w: W, s: [stem(0, 0, 70), { p: [[0, XH], [W, XH, R], [W, 0]] }] },
    o: { w: W, s: [bowl()] },
    p: { w: W, s: [{ o: 1, p: [[0, LO], [W, LO, R], [W, XH, R], [0, XH]] }, stem(0, -28.5, 70)] },
    r: { w: 21, s: [stem(0, 0, 70), { p: [[0, 40], [0, XH, 15], [23, XH]] }] },
    s: { w: 32, s: [{ p: [[31, XH], [0, XH, 13.75], [0, MID, 13.75], [32, MID, 13.75], [32, LO, 13.75], [0, LO]] }] },
    t: { w: 22, s: [{ p: [[4, 90], [4, LO, R], [24, LO]] }, { p: [[-7, XH], [24, XH]] }] },
    u: { w: W, s: [{ p: [[0, 70], [0, LO, R], [W, LO]] }, stem(W, 0, 70)] },
    y: { w: W, s: [{ p: [[0, 70], [0, LO, R], [W, LO]] }, hook] }
  };
  // the corners as points along the pen's path
  function run(s) {
    const q = s.p, n = q.length, out = []; q.forEach(([x, y, r], i) => {
      if (!r || !s.o && (!i || i === n - 1)) return out.push([x, y]); const a = q[(i + n - 1) % n], b = q[(i + 1) % n], la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y), k = Math.min(r, la / 2 + (a[2] ? 0 : la / 2), lb / 2 + (b[2] ? 0 : lb / 2)), A = [x + (a[0] - x) / la * k, y + (a[1] - y) / la * k], B = [x + (b[0] - x) / lb * k, y + (b[1] - y) / lb * k], C = [A[0] + B[0] - x, A[1] + B[1] - y];
      const a0 = Math.atan2(A[1] - C[1], A[0] - C[0]), da = TT.angDiff(a0, Math.atan2(B[1] - C[1], B[0] - C[0])); for (let j = 0; j <= 10; j++) out.push([C[0] + Math.cos(a0 + da * j / 10) * k, C[1] + Math.sin(a0 + da * j / 10) * k]);
    }); return out;
  }
  const KERN = { rB: -1, Pa: -5, ty: -2, tt: 1 };
  function set(word) { // -> strokes of the whole word, in pen units, and its length
    const l = []; let x = PEN / 2; [...word].forEach((c, i) => { const g = GLYPH[c]; if (!g) return; x += KERN[(word[i - 1] || '') + c] || 0; for (const s of g.s) l.push({ o: s.o, dot: s.dot, at: run(s).map(([a, b]) => [a + x, b]) }); x += g.w + PEN + GAP; }); return { l, w: x - GAP - PEN / 2 };
  }
  TT.letters = word => { const { l, w } = set(word), f = n => +n.toFixed(1), left = 30 * LEAN, W2 = w * WIDE + left + 100 * LEAN; // the box always holds a tall letter and a tail, so every word sits on the same line
    return `<svg viewBox="0 0 ${f(W2)} 132" style="--w:${f(W2 / 132)}" aria-hidden="true"><path transform="matrix(${WIDE} 0 ${LEAN} -1 ${f(left)} 101)" d="${l.map(s => 'M' + s.at.map(p => p.map(f).join(' ')).join('L') + (s.o ? 'Z' : '')).join('')}" fill="none" stroke="currentColor" stroke-width="${PEN}" stroke-miterlimit="8"/></svg>`; };

  // The sign's letters as solid shapes: a face, and sides running back from it.
  function solid(word, size, deep) {
    const { l, w } = set(word), k = size / 100, parts = { face: [], dot: [], side: [] }, mid = [], map = (x, y, z) => [((x - w / 2) * WIDE + (y - 40) * LEAN) * k, y * k, z];
    for (const s of l) {
      const p = s.at.filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .01), n = p.length, L = [], M = []; p.forEach((q, i) => {
        const a = p[i - 1] || (s.o ? p[n - 1] : null), b = p[i + 1] || (s.o ? p[0] : null), d1 = a && [q[0] - a[0], q[1] - a[1]], d2 = b && [b[0] - q[0], b[1] - q[1]], u = v => { const h = Math.hypot(v[0], v[1]); return [v[0] / h, v[1] / h]; }, e1 = u(d1 || d2), e2 = u(d2 || d1), m = u([-(e1[1] + e2[1]), e1[0] + e2[0]]), h = PEN / 2 / Math.max(.3, m[0] * -e1[1] + m[1] * e1[0]); L.push([q[0] + m[0] * h, q[1] + m[1] * h]); M.push([q[0] - m[0] * h, q[1] - m[1] * h]);
      });
      const quad = (to, a, b, c, d) => to.push(...a, ...b, ...c, ...a, ...c, ...d), to = s.dot ? parts.dot : parts.face, N = s.o ? n : n - 1;
      for (let i = 0; i < N; i++) { const j = (i + 1) % n, f = q => map(q[0], q[1], 0), g = q => map(q[0], q[1], -deep); quad(to, f(M[i]), f(M[j]), f(L[j]), f(L[i])); if (to === parts.face) mid.push(-1, -1, 1, -1, 1, 1); quad(parts.side, g(M[i]), g(M[j]), f(M[j]), f(M[i])); quad(parts.side, f(L[i]), f(L[j]), g(L[j]), g(L[i])); }
      if (!s.o) for (const i of [0, n - 1]) quad(parts.side, map(M[i][0], M[i][1], 0), map(L[i][0], L[i][1], 0), map(L[i][0], L[i][1], -deep), map(M[i][0], M[i][1], -deep));
    }
    const geo = a => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; }; const front = geo(parts.face); front.setAttribute('across', new T.Float32BufferAttribute(mid, 1)); return { face: front, dot: geo(parts.dot), side: geo(parts.side), w: w * WIDE * k };
  }

  // ---------- the scene ----------
  const HASH = `float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    `, NOISE = HASH + `uniform sampler2D uN;float noise(vec2 p){vec2 f=fract(p);return texture2D(uN,(p-f+f*f*(3.-2.*f)+.5)/256.).r;}
    float grain(vec2 p){return texture2D(uN,p/256.).r;}
    float fbm(vec2 p){return noise(p)*.58+noise(p*2.1+7.)*.28+noise(p*4.3+3.)*.14;}`;
  const END = `gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.0016;\n#include <encodings_fragment>`; // a grain finer than one step of colour: dark skies do not band
  const speckle = () => { const n = 256, d = new Uint8Array(n * n * 4); let q = 5; for (let i = 0; i < d.length; i++) d[i] = (q = q * 16807 % 2147483647) >> 8 & 255; const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; // random dots: read smoothly, they are the noise in the sky, the water and the tarmac
  const vec = c => { const q = TT.col(c); return new T.Vector3(q.r, q.g, q.b); };
  const HAZE = 0x36302a, SHORE = -150, SEA = -3;
  // Who is parked where: car, paint, place, the way the nose points (0 is right, a quarter turn is at the camera).
  const LINE = [
    { driver: 3, paint: { a: 0, b: 6, p: 1, f: 0 }, x: 1.05, z: .9 },
    { driver: 0, paint: { a: 6, b: 9, p: 2, f: 3 }, x: -.95, z: -1.47 },
    { driver: 5, paint: { a: 1, b: 6, p: 1, f: 2 }, x: -2.62, z: -4.29 },
    { driver: 4, paint: { a: 7, b: 2, p: 1, f: 1 }, x: -4.72, z: -6.51 }
  ].map(q => Object.assign(q, { a: 2.2 })), CARS = LINE.length;

  function build() {
    const s = new T.Scene(), cam = new T.PerspectiveCamera(27, 16 / 9, .3, 900), time = { value: 0 }, mirror = { value: 0 }, hidden = [], only = []; // hidden: left out of the reflection. only: lamps nobody sees, for the paint to mirror
    const add = (g, m, p) => { const q = new T.Mesh(g, m); if (p) q.position.set(p[0], p[1], p[2]); s.add(q); return q; }, shader = o => new T.ShaderMaterial(o), flat = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: TT.col(c) }, o)), haze = { value: vec(HAZE) }, uN = { value: speckle() };

    // sky: the city's light in low cloud
    const sky = add(new T.SphereGeometry(800, 32, 20), shader({ side: T.BackSide, depthWrite: false, uniforms: { uH: haze, uT: time, uN }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP;uniform vec3 uH;uniform float uT;${NOISE}void main(){vec3 d=normalize(vP);float h=max(0.,d.y);vec3 c=mix(uH*1.15,vec3(.0016,.0072,.0088),1.-exp(-h*10.));float k=fbm(vec2(atan(d.x,-d.z)*3.2+uT*.004,h*11.+3.))*fbm(vec2(atan(d.x,-d.z)*7.+uT*.007,h*24.));c+=uH*vec3(1.1,.95,.8)*smoothstep(.16,.5,k)*exp(-h*5.)*.8;gl_FragColor=vec4(c,1.);${END}}` })); sky.renderOrder = 1; // last of the solid things: most of it is behind the city

    // the city across the water: one drawing of many boxes, windows worked out per floor
    const rnd = (n => () => (n = n * 16807 % 2147483647) / 2147483647)(4021), towers = [];
    for (const [z, wide, lo, hi, step] of [[SHORE, 250, 5, 24, 10], [SHORE - 45, 280, 16, 44, 15], [SHORE - 110, 340, 26, 66, 22]]) for (let x = -wide; x < wide;) { const w = step * (.6 + rnd() * .7), mass = .45 + .55 * Math.exp(-Math.pow((x - 60) / 120, 2)) + .35 * Math.exp(-Math.pow((x + 130) / 45, 2)); towers.push([x + w / 2, z - rnd() * 24, w, w * (.7 + rnd() * .5), (lo + (hi - lo) * Math.pow(rnd(), 1.5)) * mass + 4]); const q = towers[towers.length - 1]; if (q[4] > 14 && rnd() < .6) towers.push([q[0] + (rnd() - .5) * w * .2, q[1] - .4, w * .55, q[3] * .6, q[4] * (1.08 + rnd() * .2)]); x += w + (rnd() < .3 ? step * .5 : .6); }
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), put = (m, i, x, y, z, a, b, c) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(a, b, c)));
    const city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), shader({ uniforms: { uH: haze, uM: mirror }, vertexShader: `varying vec3 vL,vS,vN,vW;varying float vK,vF;void main(){vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=(position+.5)*vS;vN=normal;vK=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);vec4 w=instanceMatrix*vec4(position,1.);vW=w.xyz;vec4 q=viewMatrix*w;vF=-q.z;gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec3 vL,vS,vN,vW;varying float vK,vF;uniform vec3 uH;uniform float uM;${HASH}
      void main(){if(uM>.5&&vW.y<0.)discard;vec3 wall=vec3(.011,.0135,.0135)*(.6+vK);vec3 c=wall;
        if(abs(vN.y)<.5){float across=abs(vN.x)>.5?vL.z:vL.x,wide=abs(vN.x)>.5?vS.z:vS.x;float n=floor(wide/(.85+.7*vK)),fl=floor(vS.y/1.3);vec2 u=vec2(across/wide*n,vL.y/vS.y*fl),id=floor(u),f=fract(u),e=fwidth(u);
          float strip=step(.72,fract(vK*7.3));vec2 a=mix(vec2(.2,.26),vec2(.03,.34),strip),b=mix(vec2(.8,.78),vec2(.97,.72),strip);vec2 q=smoothstep(a-e,a+e,f)*(1.-smoothstep(b-e,b+e,f));float fade=clamp(1.6-max(e.x,e.y)*1.6,0.,1.);float win=mix((b.x-a.x)*(b.y-a.y),q.x*q.y,fade);
          float r=hash(id+vK*91.),room=mix(r,hash(vec2(id.y,vK*37.))*.8+r*.2,strip),on=step(room,.2+.26*fract(vK*3.7)),t=hash(id*1.7+vK*13.);vec3 glow=t<.62?vec3(1.,.62,.25):t<.88?vec3(1.,.86,.62):vec3(.42,.86,.78);
          c+=glow*on*win*(.22+.62*hash(id+5.))*step(.5,id.y);c+=vec3(.9,.42,.13)*.10*exp(-vL.y*.16);}
        c=mix(c,uH,1.-exp(-max(0.,vF-90.)*.0046));c=mix(c,uH*1.25,.35*exp(-max(0.,vW.y+5.)*.09));gl_FragColor=vec4(c,1.);${END}}` }), towers.length); towers.forEach(([x, z, w, d, h], i) => put(city, i, x, SEA + h / 2, z, w, h, d)); city.frustumCulled = false; s.add(city);
    // what a street would put up: noodles, karaoke, coffee, hotel, parking, sake, sushi, the same signs as round the maps
    const say = ['ラーメン', 'カラオケ', '喫茶', 'ホテル', '駐車場', '寿司'], front = towers.filter(q => q[1] > SHORE - 26 && Math.abs(q[0]) < 130 && q[4] > 7);
    front.forEach(([x, z, w, d, h], i) => { if (i % 2) return; const l = [...say[(i / 2 | 0) % say.length]], c = document.createElement('canvas'); c.width = 64; c.height = 64 * l.length + 12; const X = c.getContext('2d'), hue = TT.NEON[(i / 2 | 0) * 3 % 4]; X.fillStyle = '#0d1414'; X.fillRect(0, 0, 64, 999); X.strokeStyle = X.fillStyle = hue; X.lineWidth = 4; X.strokeRect(4, 4, 56, c.height - 8); X.font = '700 46px "Yu Gothic","Hiragino Sans","Noto Sans CJK JP",sans-serif'; X.textAlign = 'center'; X.textBaseline = 'middle'; l.forEach((q, k) => X.fillText(q, 32, 64 * k + 40)); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const tall = Math.min(h * .8, l.length * 3.1); add(new T.PlaneGeometry(tall / l.length * .94, tall), new T.MeshBasicMaterial({ map: t, color: 0xc8c8c8 }), [x + (rnd() - .5) * w * .5, SEA + h * .55 + 1, z + d / 2 + .2]); });
    const beacon = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), flat(0xff3a24), 9), high = towers.slice().sort((a, b) => b[4] - a[4]).slice(0, 9); high.forEach(([x, z, , , h], i) => put(beacon, i, x, SEA + h + .8, z, .9, .9, .9)); beacon.frustumCulled = false; s.add(beacon);

    // the bay: every light on the shore drawn out down the water towards you
    const strip = document.createElement('canvas'); strip.width = 1024; strip.height = 1; { const x = strip.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1); for (let i = 0; i < 90; i++) { const w = 2 + rnd() * 9, X = rnd() * 1024, g = x.createLinearGradient(X - w, 0, X + w, 0), c = rnd() < .62 ? '#ffb765' : TT.NEON[rnd() * 5 | 0]; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - w, 0, w * 2, 1); } }
    const lamps = new T.CanvasTexture(strip); lamps.wrapS = T.RepeatWrapping;
    const sea = add(new T.PlaneGeometry(900, 260).rotateX(-PI / 2), shader({ uniforms: { uH: haze, uS: { value: lamps }, uT: time, uN }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;uniform vec3 uH;uniform float uT;uniform sampler2D uS;${NOISE}void main(){vec3 d=vW-cameraPosition;float far=-d.z;vec2 r=vec2(noise(vec2(vW.x*.35+uT*.22,vW.z*1.1+uT*.5)),noise(vec2(vW.x*.9-uT*.3,vW.z*2.3-uT*.35)));float a=d.x/far*160.;vec3 l=texture2D(uS,vec2((a+(r.x-.5)*7.+(r.y-.5)*3.)/310.,.5)).rgb;float near=smoothstep(150.,60.,far);vec3 c=vec3(.004,.016,.017)+uH*.22*(1.-near)+l*l*(.12+.95*smoothstep(.42,.72,r.x*.6+r.y*.4))*(1.-near*.75);gl_FragColor=vec4(c,1.);${END}}` }), [0, SEA, SHORE + 130]); hidden.push(sea);

    // the expressway over the bay: lamps on masts, white lights coming, red ones going
    const RZ = -60, RY = 1.1, dark = new T.MeshPhongMaterial({ color: TT.col(0x2a3334), specular: 0x050505 }), road = add(new T.BoxGeometry(420, .5, 9), dark, [0, RY - .25, RZ]), rail = add(new T.BoxGeometry(420, .3, .25), dark, [0, RY + .15, RZ + 4.4]), legs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), dark, 15), masts = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), dark, 38), bulbs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), flat(0xffc375), 19);
    for (let i = 0; i < 15; i++) put(legs, i, (i - 7) * 28 + 9, (SEA + RY) / 2 - .5, RZ, 2.4, RY - SEA, 5); for (let i = 0; i < 19; i++) { const x = (i - 9) * 19 + 4; put(masts, i * 2, x, RY + 3.2, RZ - 4.2, .16, 6.4, .16); put(masts, i * 2 + 1, x, RY + 6.4, RZ - 3.2, .13, .13, 2.2); put(bulbs, i, x, RY + 6.26, RZ - 2.4, .34, .16, .9); } for (const q of [legs, masts, bulbs]) { q.frustumCulled = false; s.add(q); } hidden.push(legs, road);
    const soft = TT.lightSpot(), glowing = (n, map) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: map || soft, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; s.add(m); return m; }, tint = new T.Color();
    const pools = glowing(19); for (let i = 0; i < 19; i++) { put(pools, i, (i - 9) * 19 + 4, RY + 6.2, RZ - 2.2, 3.4, 2.6, 1); pools.setColorAt(i, tint.setRGB(.5, .27, .09)); }
    const N = 48, bodies = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshPhongMaterial({ color: 0xffffff, specular: 0x111111 }), N * 2), eyes = glowing(N), cars = Array.from({ length: N }, (_, i) => ({ x: (i / N + rnd() * .02) * 340 - 170, to: i % 2 ? 1 : -1, v: 9 + (i % 2 ? 2 : 0) + (i * 7 % 5) * .25 })); bodies.frustumCulled = false; s.add(bodies); cars.forEach((c, i) => { const p = TT.col([0x8b3a2a, 0x5d6a6b, 0xa39a86, 0x33474d, 0x97762f][i * 7 % 5]); bodies.setColorAt(i * 2, p); bodies.setColorAt(i * 2 + 1, TT.col(0x1c2528)); });
    cars.forEach((c, i) => eyes.setColorAt(i, c.to > 0 ? tint.setRGB(1, .1, .05) : tint.setRGB(1, .88, .66)));
    const traffic = dt => { cars.forEach((c, i) => { c.x += c.to * c.v * dt; if (c.x > 170) c.x -= 340; if (c.x < -170) c.x += 340; const z = RZ + (c.to > 0 ? 2 : -2), h = .75; put(bodies, i * 2, c.x, RY + .25 + h / 2, z, 3.1, h, 1.5); put(bodies, i * 2 + 1, c.x - c.to * .2, RY + .3 + h, z, 1.6, .7, 1.3); put(eyes, i, c.x - 1.6, RY + .68, z + .9, c.to > 0 ? 1.2 : 1.9, c.to > 0 ? .55 : .85, 1); }); bodies.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = true; };

    // the name, standing on the edge of the deck
    const SZ = -7.4, BASE = 2.75, sign = solid(TT.CONFIG.name, 1.27, .2), face = shader({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: 'attribute float across;varying float vA;void main(){vA=across;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying float vA;${HASH}void main(){float a=abs(vA);gl_FragColor=vec4(mix(vec3(1.,.93,.78),vec3(1.,.60,.27),smoothstep(.30,1.,a)),1.);${END}}` }), dots = flat(0xff4a2c), sides = new T.MeshBasicMaterial({ color: TT.col(0x7d2a16), side: T.DoubleSide }), frame = new T.Group(); frame.position.set(0, BASE, SZ); s.add(frame);
    dots.side = T.DoubleSide; // the tube's hot middle wins where strokes cross
    const lettering = new T.Mesh(sign.face, face); lettering.renderOrder = 4; frame.add(lettering, new T.Mesh(sign.dot, dots), new T.Mesh(sign.side, sides));
    const steel = new T.MeshPhongMaterial({ color: TT.col(0x3a4243), specular: 0x222222, shininess: 30 }), bar = (x, y, z, a, b, c, tilt) => { const m = new T.Mesh(new T.BoxGeometry(a, b, c), steel); m.position.set(x, y, z); if (tilt) m.rotation.x = tilt; frame.add(m); return m; };
    for (const y of [.25, .66]) bar(0, y, -.36, sign.w + .5, .07, .07); const posts = 7; for (let i = 0; i < posts; i++) { const x = (i / (posts - 1) - .5) * sign.w; bar(x, -.95, -.42, .08, 3.7, .08); bar(x, -1.15, -1.15, .06, 3.6, .06, .42); }

    // the deck's edge: the same lit tube that runs round every map
    add(new T.BoxGeometry(80, .2, .3), dark, [0, .1, -9.4]); add(new T.BoxGeometry(80, .05, .06), flat(0xff6a3c), [0, .22, -9.3]);

    // ---------- the cars ----------
    const kit = TT.tubKit(), line = LINE.map((q, i) => { const m = TT.makeStreet({ id: i, driver: q.driver, paint: q.paint }, kit); m.position.set(q.x, 0, q.z); m.rotation.y = -q.a; m.userData.update({ a: q.a, vx: 0, vz: 0, state: 'drive', lastHitT: 0, fx: {} }, null, .016); m.traverse(o => { o.castShadow = o.receiveShadow = false; }); s.add(m); return m; });
    const FRESNEL = 'float fr=.10+.90*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);\n' + T.ShaderChunk.envmap_fragment.replace(/\breflectivity\b/g, '(reflectivity*fr)'), gloss = m => { m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <envmap_fragment>', FRESNEL); }; };
    const room = new T.WebGLCubeRenderTarget(256, { format: T.RGBAFormat, encoding: T.sRGBEncoding, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), eye = new T.CubeCamera(.5, 900, room); eye.position.set(1, .9, 1.5); s.add(eye);
    const lampMat = kit.mat('lamp'), lampOf = line.map(m => { const own = lampMat.clone(); own.envMap = null; m.traverse(o => { if (o.material === lampMat) o.material = own; }); return own; }), seen = new Set(); line.forEach(m => m.traverse(o => { const q = o.material; if (!q || seen.has(q)) return; seen.add(q); if (q.envMap) { q.envMap = room.texture; q.combine = T.AddOperation; q.reflectivity = q === kit.mats.glass ? 1 : .8; gloss(q); } }));
    // lamps for the paint to catch: two long tubes over the row and one low in front of it
    for (const [x, y, z, a, b, c, k] of [[0, 5.5, 3.2, 26, .1, .5, 1.5], [0, 7, -2.5, 26, .1, .35, .8], [-7, 2.2, 13, 9, .7, .1, .7]]) { const m = add(new T.BoxGeometry(a, b, c), new T.MeshBasicMaterial({ color: new T.Color(k, k * .9, k * .74) }), [x, y, z]); m.visible = false; only.push(m); }
    s.add(new T.HemisphereLight(0x9fb9b8, 0x2a1c12, .2)); const lit = (c, k, x, y, z) => { const l = new T.DirectionalLight(TT.col(c), k); l.position.set(x, y, z); s.add(l); }; lit(0xffe9cc, .62, -4, 6, 5); lit(0xffcf96, 1.5, 3, 4, -7); lit(0x6fd0c4, .5, -9, 2, -1);

    // headlights: the lens flares when it points at you
    const flare = (() => { const c = document.createElement('canvas'), n = 256; c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = (i + .5) / n * 2 - 1, b = (k + .5) / n * 2 - 1, d = Math.hypot(a, b), v = Math.max(0, 1 - d) * (Math.exp(-d * d * 260) * 1.1 + Math.exp(-d * 11) * .42 + Math.exp(-Math.abs(b) * 90 - Math.abs(a) * 5) * .22), o = (k * n + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = Math.min(1, v) * 255; } x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
    const beams = glowing(CARS * 2, flare), heads = line.map(m => { const l = kit.lamps(m.userData.driver); return [-1, 1].map(k => new T.Vector3(l[0] + .06, l[1], l[2] * k).applyAxisAngle(new T.Vector3(0, 1, 0), m.rotation.y).add(m.position)); }); beams.renderOrder = 5;

    // ---------- the wet deck ----------
    // (both pictures the scene takes of itself are kept in screen colours, so one graphics program does for them and for the screen)
    const rt = new T.WebGLRenderTarget(16, 16, { encoding: T.sRGBEncoding, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), low = new T.PerspectiveCamera(), toMirror = new T.Matrix4(), power = Array(CARS).fill(1);
    const deck = add(new T.PlaneGeometry(80, 40).rotateX(-PI / 2), shader({ extensions: { derivatives: true, shaderTextureLOD: true }, uniforms: { uR: { value: rt.texture }, uV: { value: toMirror }, uC: { value: LINE.map(q => new T.Vector4(q.x, q.z, Math.cos(q.a), Math.sin(q.a))) }, uP: { value: power }, uN },
      vertexShader: 'varying vec3 vW;varying vec4 vR;uniform mat4 uV;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uV*w;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;varying vec4 vR;uniform sampler2D uR;uniform vec4 uC[${CARS}];uniform float uP[${CARS}];${NOISE}
      void main(){vec2 p=vW.xz;
        float grit=(grain(p*46.)-.5)*.65+(grain(p*17.+9.)-.5)*.6,worn=fbm(p*.55),wet=smoothstep(.44,.56,fbm(p*vec2(.34,.52)+vec2(3.7,9.1)));
        vec3 base=vec3(.021,.0205,.0195)*(.62+.7*worn)*(1.+grit*1.3);
        // bays: painted lines, half worn away
        float u=p.x+p.y*.7265;float bay=abs(fract((u-1.704)/3.72)-.5)*3.72,line=1.-smoothstep(.055,.055+fwidth(u)*1.2,bay);line*=(1.-smoothstep(-.05,0.,p.y-(u<-2.?-1.6:u<1.?1.1:3.3)))*smoothstep(.30,.52,grain(p*5.)*.6+grain(p*21.)*.4+.10);base=mix(base,vec3(.30,.285,.25)*(.8+grit*.5),line*.62);
        vec3 light=vec3(.30,.31,.29)+vec3(1.,.86,.66)*1.5*exp(-pow((p.y+6.)/4.6,2.))*exp(-pow(p.x/8.5,2.));float shade=1.;
        for(int i=0;i<${CARS};i++){vec2 d=p-uC[i].xy;vec2 l=vec2(d.x*uC[i].z+d.y*uC[i].w,-d.x*uC[i].w+d.y*uC[i].z);vec2 b=abs(l)-vec2(1.18,.62);float o=length(max(b,0.))+min(max(b.x,b.y),0.);shade*=1.-.93*(1.-smoothstep(-.12,.62,o));
          float a=l.x-1.35;if(a>0.){float s=.42+a*.30;float k=0.;for(int j=0;j<2;j++){float v=(l.y-(j==0?-.55:.55)*(1.+a*.12))/s;k+=exp(-v*v*1.6);}light+=vec3(1.,.86,.60)*uP[i]*k*30.*smoothstep(.05,1.1,a)/(1.+a*a*.75);}}
        vec3 c=base*light*shade;
        // what stands behind it, upside down: sharp in the puddles, drawn out and broken up on the damp grain
        vec2 r=vR.xy/vR.w;float g=grit*.5+(grain(p*7.)-.5)*.5;vec2 jog=vec2(g*.010,g*.028)*(1.-wet*.86);vec3 m=vec3(0.);float rough=mix(3.1,1.1,wet),spread=mix(.030,.007,wet);
        for(int i=-2;i<=2;i++)m+=texture2DLodEXT(uR,r+jog+vec2(0.,float(i)*spread*1.4),rough).rgb*(3.-abs(float(i)));m/=9.;m*=m*(.3+.7*m);
        float up=normalize(cameraPosition-vW).y,fr=.05+.95*pow(1.-up,5.);c=mix(c,m,clamp(fr*mix(.75,1.3,wet),0.,.95)*mix(.55,1.,shade));
        c*=1.-.62*smoothstep(.17,.27,-p.x/(9.6-p.y))*smoothstep(-7.,-5.,p.y); // the near left corner is out of the lights: the menu words stand there
        gl_FragColor=vec4(c,1.);${END}}` }), [0, 0, 10.6]); hidden.push(deck);

    // ---------- each frame ----------
    let clock = 0, size = '', caught = false; const at = new T.Vector3(), aim = new T.Vector3(), dir = new T.Vector3(), buf = new T.Vector2(), want = Array(CARS).fill(1), BIAS = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
    function step(dt) {
      if (still.matches) dt = 0; clock += dt; time.value = clock; traffic(dt);
      // The lights answer the menu: everyone for a party, one car for a season, side lights for the settings.
      const f = document.querySelector('.scr-title .f'), k = f && f.dataset.f; for (let i = 0; i < CARS; i++) { want[i] = k === 'season' ? (i ? .0 : 1) : k === 'settings' ? .12 : 1; power[i] += (want[i] - power[i]) * (dt ? 1 - Math.exp(-dt * 9) : 1); lampOf[i].emissive.setRGB(.95, .86, .62).multiplyScalar(.12 + .88 * power[i]); lampOf[i].color.setRGB(1, .88, .7).multiplyScalar(.25 + .75 * power[i]); }
      line.forEach((m, i) => { m.userData.car.position.y = dt ? Math.sin(clock * 47 + i * 2) * .0022 : 0; });
      if (dt || !size) beacon.material.color.setRGB(1, .05, .02).multiplyScalar(.45 + .55 * Math.max(0, Math.sin(clock * 1.7)));
      const a = Math.sin(clock * .11), b = Math.sin(clock * .083 + 1.2); at.set(a * .8, 1.3 + b * .07, 9.6); aim.set(a * .12, 1.5, -4); cam.position.copy(at); cam.lookAt(aim);
    }
    function draw(r) {
      const el = r.domElement, W0 = el.clientWidth, H0 = Math.max(1, el.clientHeight); r.getDrawingBufferSize(buf); const key = buf.x + 'x' + buf.y; if (key !== size) { size = key; rt.setSize(Math.max(8, Math.round(buf.x * .4)), Math.max(8, Math.round(buf.y * .4))); cam.aspect = W0 / H0; cam.fov = cam.aspect >= 1.7 ? 27 : 2 * Math.atan(Math.tan(27 * PI / 360) * 1.7 / cam.aspect) * 180 / PI; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
      heads.forEach((l, i) => { dir.set(Math.cos(LINE[i].a), 0, Math.sin(LINE[i].a)); l.forEach((h, j) => { at.copy(cam.position).sub(h).normalize(); const face = Math.pow(Math.max(0, at.dot(dir)), 2.2), k = .6 + face * 2.6, n = i * 2 + j; at.multiplyScalar(.3).add(h); put(beams, n, at.x, at.y, at.z, k, k, 1); beams.setColorAt(n, tint.setRGB(1, .9, .72).multiplyScalar(power[i] * (.25 + .75 * face))); }); }); beams.instanceMatrix.needsUpdate = beams.instanceColor.needsUpdate = true;
      const back = r.getRenderTarget(), vis = (l, v) => { for (const m of l) m.visible = v; };
      if (!caught) { caught = true; mirror.value = 1; vis(hidden, false); vis(line, false); vis([beams], false); vis(only, true); eye.update(r, s); vis(only, false); vis(line, true); vis([beams], true); vis(hidden, true); }
      // the deck's reflection: the same scene from as far below the floor as the camera is above it
      low.position.set(cam.position.x, -cam.position.y, cam.position.z); low.up.set(0, -1, 0); low.lookAt(aim.x, -aim.y, aim.z); low.projectionMatrix.copy(cam.projectionMatrix); low.projectionMatrixInverse.copy(cam.projectionMatrixInverse); low.updateMatrixWorld(); toMirror.copy(BIAS).multiply(low.projectionMatrix).multiply(low.matrixWorldInverse);
      mirror.value = 1; vis(hidden, false); r.setRenderTarget(rt); r.clear(); r.render(s, low); r.setRenderTarget(back); vis(hidden, true); mirror.value = 0; r.render(s, cam); TT.keepPrograms(r);
    }
    step(0); return { step, draw, scene: s, cam, sign: frame };
  }
  let stage = null;
  TT.title = { on(v) { try { v.stage = stage || (stage = build()); } catch (e) { console.warn(e); } }, off(v) { v.stage = null; } };
})();
