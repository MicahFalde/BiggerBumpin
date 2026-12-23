// Sawmill: a bare timber floor walled all round. Saw blades come out of slots in the wall, run along grooves in the
// floor and go back in on the far side. One at a time to begin with, then more, and faster.
// TT.saws (saws.js) owns the blade itself: the warning, the run and the hits. This file only decides which, when and how fast.
(function (g) {
  const TT = g.TT, HX = 22, HZ = 12, MOUTH = 4, E = .6, C = 4, X = HX - E, Z = HZ - E; // half sizes, half goal mouth, wall inset, corner radius, wall lines
  const WARN = 1.6, R = 1.15, V0 = 11, V1 = 16, CALM = 5; // warning, blade radius, slowest and fastest run, quiet start of a round
  // Mirror pairs, so neither side is worse off. Every slot is clear of the goal mouths, and no groove comes within 5 units of a flag stand.
  const LANES = [[-12, -Z, -9.5, Z], [12, -Z, 9.5, Z], [-16, -Z, 3, Z], [16, -Z, -3, Z], [-X, -6, X, -6], [-X, 6, X, 6]].map(([x1, z1, x2, z2]) => ({ x1, z1, x2, z2 }));
  // Spawn angle: team 0 on the -x half, team 1 its mirror on the +x half. With alternating seats the slots form
  // mirror pairs, so a symmetric deck gives every tub an equal start; odd seats fall back to unique slots.
  const ang = (i, n, team) => { const side = team === 0 || team === 1 ? team : i % 2, pair = side === i % 2, k = pair ? Math.ceil(n / 2) : n, f = -Math.PI / 2 + Math.PI * ((pair ? i >> 1 : i) + .5) / k; return side ? f : Math.PI - f; };
  function rim() {
    const out = [], s = (x1, z1, x2, z2, o) => out.push(Object.assign({ x1, z1, x2, z2, kind: 'rail' }, o)), N = 5;
    for (const e of [-1, 1]) {
      s(-X + C, e * Z, X - C, e * Z); s(e * X, -MOUTH, e * X, MOUTH, { mouth: e < 0 ? 0 : 1 });
      for (const f of [-1, 1]) {
        s(e * X, f * MOUTH, e * X, f * (Z - C));
        for (let i = 0; i < N; i++) { const a = i / N * Math.PI / 2, b = (i + 1) / N * Math.PI / 2; s(e * (X - C + C * Math.cos(a)), f * (Z - C + C * Math.sin(a)), e * (X - C + C * Math.cos(b)), f * (Z - C + C * Math.sin(b))); }
      }
    }
    return out;
  }
  const saws = w => w.props.filter(p => p.kind === 'saw' && !p.dead);
  TT.arena({
    // Every mode with a closed rim, whatever gets added. Not Overboard: the blades need a wall to come out of and a floor to run on.
    id: 'sawmill', old: true, name: 'Sawmill', size: 11, radius: Math.hypot(HX, HZ), half: { x: HX, z: HZ }, get only() { return Object.keys(TT.modes).filter(id => !TT.modes[id].openEdge); },
    frame: { x: HX + .6, z: HZ + .8 }, lanes: LANES,
    has: (x, z) => Math.abs(x) < HX && Math.abs(z) < HZ && !(Math.abs(x) > HX - 2 && Math.abs(z) > HZ - 2),
    walls: rim,
    goals: () => [{ x: -X, z: 0, w: MOUTH * 2, axis: 'x' }, { x: X, z: 0, w: MOUTH * 2, axis: 'x' }],
    init(w) {
      if (w.mode.goals || w.mode.id === 'ball') w.walls = w.walls.filter(s => s.mouth == null);
      w.a = { saw: CALM, last: -1 };
    },
    step(w, dt, counting) {
      const a = w.a; if (counting || !TT.saws || (a.saw -= dt) > 0) return;
      const live = saws(w), most = 1 + (w.clock > 25) + (w.clock > 70); // blades out at once, a mode's own included
      if (live.length >= most) { a.saw = .4; return; }
      const free = LANES.map((_, i) => i).filter(i => i !== a.last && !live.some(p => p.lane === i)), i = free[Math.floor(w.rnd() * free.length)], l = LANES[i], back = w.rnd() < .5;
      const p = TT.saws.launch(w, back ? { x1: l.x2, z1: l.z2, x2: l.x1, z2: l.z1 } : l, { warn: WARN, v: Math.min(V1, V0 + w.clock * .04), r: R });
      if (p) p.lane = i;
      a.last = i; a.saw = Math.max(1.6, 4.5 - w.clock * .03) + w.rnd() * 1.5;
    },
    floor: () => TT.FLAT,
    // The strip a blade is about to cross: all of it that it reaches within a second, and its first stretch while it still warns.
    danger(w, x, z) {
      let d = 0;
      for (const p of saws(w)) {
        const v = Math.hypot(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v, wait = Math.max(0, p.warn || 0); if (wait > 1) continue;
        const u = (x - p.x) * ux + (z - p.z) * uz, off = Math.abs((x - p.x) * uz - (z - p.z) * ux), far = v * (1.1 - wait);
        if (u < -p.r || u > far + 2 || off > p.r + 1.9) continue; d = Math.max(d, off < p.r + 1.2 ? 1 : .5);
      }
      return d;
    },
    spawn(i, n, team) { const a = ang(i, n, team); return { x: Math.cos(a) * 9, z: Math.sin(a) * 9 }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
