// Lighthouse Rock: an oval rock with a raised middle, reached by four ramps; the cliff faces between them block.
// The wind sweeps round the rock, slowly turning, in gusts. It blows harder up on the top.
(function (g) {
  const TT = g.TT, RX = 25, RZ = 16, TOP = 1.6, MOUTH = 3, GRAV = 26;
  const PX = 8, PZ = 4, XR = 15, ZR = 10, ZW = 4; // plateau half extents, ramp foot, z-ramp half width
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  // Height and its slope (dh/dx, dh/dz) at x,z.
  function height(x, z) {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax < PX && az < PZ) return [TOP, 0, 0];
    if (az < PZ && ax < XR) return [TOP * (XR - ax) / (XR - PX), -Math.sign(x) * TOP / (XR - PX), 0];
    if (ax < ZW && az < ZR) return [TOP * (ZR - az) / (ZR - PZ), 0, -Math.sign(z) * TOP / (ZR - PZ)];
    return [0, 0, 0];
  }
  TT.lighthouseHeight = height;
  // Cliff faces: wherever the deck is raised more than half a tub-lip above its neighbour.
  function cliffs() {
    const out = [], s = (x1, z1, x2, z2) => out.push({ x1, z1, x2, z2, r: .3, bounce: .6, kind: 'cliff' });
    const xf = XR - (XR - PX) * .5 / TOP, zf = ZR - (ZR - PZ) * .5 / TOP; // where a ramp drops under half a unit
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      s(sx * ZW, sz * PZ, sx * xf, sz * PZ);     // plateau edge plus x-ramp side
      s(sx * ZW, sz * PZ, sx * ZW, sz * zf);     // z-ramp side
    }
    return out;
  }
  function rim() {
    const out = [], N = 36, ax = RX - 1.1, az = RZ - 1.1;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, s = { x1: Math.cos(a) * ax, z1: Math.sin(a) * az, x2: Math.cos(b) * ax, z2: Math.sin(b) * az, kind: 'rail' };
      if (Math.abs((s.z1 + s.z2) / 2) < MOUTH) s.mouth = s.x1 + s.x2 < 0 ? 0 : 1;
      out.push(s);
    }
    return out;
  }
  TT.arena({
    id: 'lighthouse', old: true, name: 'Lighthouse Rock', size: 13, radius: RX, half: { x: RX, z: RZ },
    has: (x, z) => (x / RX) * (x / RX) + (z / RZ) * (z / RZ) < 1,
    walls: open => open ? cliffs() : cliffs().concat(rim()),
    goals: () => [{ x: -(RX - 1.1), z: 0, w: MOUTH * 2, axis: 'x' }, { x: RX - 1.1, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
      w.a = { dir: w.rnd() * Math.PI * 2, turn: (w.rnd() < .5 ? -1 : 1) * .2, str: .5, want: .7, gust: 3, wx: 0, wz: 0, check: 0 };
    },
    step(w, dt) {
      const a = w.a;
      a.gust -= dt; if (a.gust <= 0) { a.gust = 2.5 + w.rnd() * 3; a.want = .35 + w.rnd() * .65; if (w.rnd() < .12) a.turn = -a.turn; w.emit('arena', { what: 'gust', str: a.want }); }
      a.str += (a.want - a.str) * Math.min(1, dt * .9); a.dir += a.turn * dt;
      a.wx = Math.cos(a.dir) * a.str * 8; a.wz = Math.sin(a.dir) * a.str * 8;
      // A cliff over open water is no longer a cliff.
      a.check -= dt; if (a.check <= 0) { a.check = .4; for (const s of w.walls) if (s.kind === 'cliff') { const mx = (s.x1 + s.x2) / 2, mz = (s.z1 + s.z2) / 2, nx = s.z1 === s.z2 ? 0 : 1, nz = 1 - nx; if (!w.floorAt(mx + nx * .8, mz + nz * .8) && !w.floorAt(mx - nx * .8, mz - nz * .8)) s.kind = 'cliffGone', s.x1 = s.x2 = s.z1 = s.z2 = 999; } }
    },
    floor(w, x, z) {
      const [h, dx, dz] = height(x, z), k = h > TOP - .01 ? 1.35 : 1, a = w.a;
      return { h, vx: 0, vz: 0, gx: -dx * GRAV + (a.wx || 0) * k, gz: -dz * GRAV + (a.wz || 0) * k, slip: 0 };
    },
    // Downwind of you is water: the nearer the rim in the direction the wind blows, the riskier.
    danger(w, x, z) {
      const a = w.a, s = a.str || 0; if (!s) return 0;
      const px = x + Math.cos(a.dir) * 4, pz = z + Math.sin(a.dir) * 4, e = (px / RX) * (px / RX) + (pz / RZ) * (pz / RZ);
      return e < .7 ? 0 : Math.min(1, (e - .7) * 2.5 * s);
    },
    // Everyone starts at a ramp head round the top, so no one starts nearer the water than anyone else.
    spawn(i, n, team) { const a = ang(i, n, team); return { x: Math.cos(a) * 7, z: Math.sin(a) * 7 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
