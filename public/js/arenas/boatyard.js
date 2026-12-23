// Boatyard: a cross of slipways round a mast. The boom swings a quarter turn at a time and knocks tubs about.
// Each arm is a seesaw plank that tips toward whichever end carries more weight.
(function (g) {
  const TT = g.TT, LX = 24, LZ = 16, WX = 10, WZ = 8, MOUTH = 3, E = .6; // how far the side and the up/down arms reach; half width of the up/down and of the side arms
  const BOOM = 9.5, SEGS = 3, RISE = .52, GRAV = 26 * 1.6;
  // Each arm's seesaw: piv and half say where it pivots and how far it runs either way, wide is half its width, max the tilt that lifts an end by RISE.
  const seesaw = (ux, uz, piv, half, wide) => ({ ux, uz, piv, half, wide, max: Math.atan(RISE / half) });
  const ARMS = TT.BOATYARD_ARMS = [seesaw(1, 0, 17, 5, WZ), seesaw(0, 1, 11, 3, WX), seesaw(-1, 0, 17, 5, WZ), seesaw(0, -1, 11, 3, WX)];
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  // Which seesaw (index into ARMS) a point is on, and how far along from its pivot.
  function plank(x, z) {
    for (let k = 0; k < 4; k++) { const A = ARMS[k], u = x * A.ux + z * A.uz, v = Math.abs(x * A.uz - z * A.ux); if (v < A.wide && u > A.piv - A.half && u < A.piv + A.half) return [k, u - A.piv]; }
    return null;
  }
  function rim() {
    const X = LX - E, Z = LZ - E, I = WX - E, K = WZ - E, P = [[X, -K], [X, K], [I, K], [I, Z], [-I, Z], [-I, K], [-X, K], [-X, -K], [-I, -K], [-I, -Z], [I, -Z], [I, -K]], out = [];
    for (let i = 0; i < P.length; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % P.length];
      if (Math.abs(x1) === X && x1 === x2) { const s = Math.sign(z2 - z1); out.push({ x1, z1, x2, z2: -s * MOUTH, kind: 'rail' }, { x1, z1: -s * MOUTH, x2, z2: s * MOUTH, kind: 'rail', mouth: x1 < 0 ? 0 : 1 }, { x1, z1: s * MOUTH, x2, z2, kind: 'rail' }); }
      else out.push({ x1, z1, x2, z2, kind: 'rail' });
    }
    return out;
  }
  function placeBoom(w) {
    const a = w.a, c = Math.cos(a.ang), s = Math.sin(a.ang);
    a.boom.forEach((b, j) => {
      const r0 = .9 + (BOOM - .9) * j / SEGS, r1 = .9 + (BOOM - .9) * (j + 1) / SEGS, rm = (r0 + r1) / 2;
      Object.assign(b, { x1: c * r0, z1: s * r0, x2: c * r1, z2: s * r1, vx: -s * rm * a.w, vz: c * rm * a.w });
    });
  }
  TT.arena({
    id: 'boatyard', old: true, name: 'Boatyard', size: 12, radius: Math.hypot(LX, WZ), half: { x: LX, z: LZ, wx: WX, wz: WZ }, boom: BOOM,
    has: (x, z) => (Math.abs(x) < LX && Math.abs(z) < WZ) || (Math.abs(x) < WX && Math.abs(z) < LZ),
    walls(open) { const out = [{ x1: 0, z1: 0, x2: 0, z2: 0, r: .7, bounce: .9, kind: 'mast' }]; return open ? out : out.concat(rim()); },
    goals: () => [{ x: -(LX - E), z: 0, w: MOUTH * 2, axis: 'x' }, { x: LX - E, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
      const boom = []; for (let j = 0; j < SEGS; j++) { const b = { x1: 0, z1: 0, x2: 0, z2: 0, r: .45, bounce: .9, hop: 1.3, kind: 'boom' }; boom.push(b); w.walls.push(b); }
      // The boom rests over the water between two arms, and swings a quarter turn across one arm at a time.
      const start = Math.PI / 4 + Math.floor(w.rnd() * 4) * Math.PI / 2;
      w.a = { ang: start, from: start, to: start, w: 0, phase: 'rest', t: 4 + w.rnd() * 2, boom, tilt: [0, 0, 0, 0], tv: [0, 0, 0, 0] };
      placeBoom(w);
    },
    step(w, dt, counting) {
      const a = w.a;
      if (!counting) {
        a.t -= dt;
        if (a.phase === 'rest' && a.t <= 0) { a.phase = 'tell'; a.t = 1.1; a.to = a.from + (w.rnd() < .5 ? -1 : 1) * Math.PI / 2; w.emit('arena', { what: 'tell', to: a.to }); }
        else if (a.phase === 'tell' && a.t <= 0) { a.phase = 'swing'; a.t = .9; w.emit('arena', { what: 'swing' }); }
        else if (a.phase === 'swing') {
          const p = 1 - Math.max(0, a.t) / .9, e = p * p * (3 - 2 * p), na = a.from + (a.to - a.from) * e;
          a.w = (na - a.ang) / dt; a.ang = na;
          if (a.t <= 0) { a.phase = 'rest'; a.t = 2.2 + w.rnd() * 2; a.from = a.ang = a.to; a.w = 0; w.emit('arena', { what: 'rest' }); }
        }
        if (a.phase === 'tell') a.w = 0;
      }
      placeBoom(w);
      // Seesaws: weight on each end tips the plank; a spring levels it again.
      const torque = [0, 0, 0, 0];
      if (!counting) for (const t of w.tubs) if (t.state === 'drive' && t.y < .1) { const p = plank(t.x, t.z); if (p) torque[p[0]] += p[1] / ARMS[p[0]].half; }
      for (let k = 0; k < 4; k++) {
        const acc = -torque[k] * 1.6 - a.tilt[k] * 6 - a.tv[k] * 3.2;
        a.tv[k] += acc * dt; a.tilt[k] += a.tv[k] * dt;
        if (Math.abs(a.tilt[k]) > ARMS[k].max) { if (Math.abs(a.tv[k]) > .35) w.emit('arena', { what: 'thunk', arm: k }); a.tilt[k] = Math.sign(a.tilt[k]) * ARMS[k].max; a.tv[k] = 0; }
      }
    },
    floor(w, x, z) {
      const p = plank(x, z); if (!p) return TT.FLAT;
      const A = ARMS[p[0]], th = w.a.tilt[p[0]], s = Math.tan(th);
      return { h: p[1] * s, vx: 0, vz: 0, gx: -A.ux * s * GRAV, gz: -A.uz * s * GRAV, slip: 0 };
    },
    // Inside the boom's reach while it is about to swing or swinging, worst along the arm it will sweep.
    danger(w, x, z) {
      const a = w.a, r = Math.hypot(x, z); if (!a.boom || r > BOOM + 1.5) return 0;
      if (a.phase === 'rest') return a.t < 1 ? .3 : 0;
      let d = Math.atan2(z, x) - a.ang, sweep = a.to - a.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      return Math.sign(d) === Math.sign(sweep) && Math.abs(d) <= Math.abs(sweep) + .3 ? 1 : .2;
    },
    spawn(i, n, team) {
      const a = ang(i, n, team), k = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4, A = ARMS[k], off = Math.atan2(Math.sin(a - k * Math.PI / 2), Math.cos(a - k * Math.PI / 2)) / (Math.PI / 4) * 3;
      return { x: A.ux * 12 + A.uz * -off, z: A.uz * 12 + A.ux * off };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
