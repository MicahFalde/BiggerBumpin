// Ducklings, solo or in teams: drive over a duckling and it waddles along behind you. Longest line when the time runs out wins.
// A hard bump shakes some loose, the harder the more; cutting through a rival's line takes every duckling behind the cut.
// t.score is the length of the line. trail(w, t, i) is where duckling i of a line is. Events: 'duck' {id, x, z}, 'scatter' {id, by, n, x, z}, 'cut' {id, by, n, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 90, GAP = .3, FIRST = 2.3, NEXT = 1.25, HARD = 11, GRACE = 1.4, PHYS = { fric: 2.6, bounce: .3, slope: .5, wall: .5 };
  const live = t => t.state === 'drive', most = w => 12 + w.tubs.length * 3;
  function trail(w, t, i) { const l = w.m.trail[t.id], k = Math.min(l.length - 1, Math.round((FIRST + i * NEXT) / GAP)); return l[k] || [t.x, t.z]; }
  function loose(w, x, z, o) { return w.addProp(Object.assign({ kind: 'duck', x, z, y: 0, vx: 0, vz: 0, vy: 0, r: .5, wait: 0, from: -1, a: w.rnd() * 6.28, step: waddle }, o)); }
  function waddle(w, p, dt) {
    p.wait -= dt; p.turn = (p.turn || 0) - dt; if (p.turn <= 0) { p.turn = .6 + w.rnd() * 1.6; p.a += (w.rnd() - .5) * 2.6; if (K.wallDist(w, p.x + Math.cos(p.a) * 2, p.z + Math.sin(p.a) * 2) < .8 || !w.floorAt(p.x + Math.cos(p.a) * 2, p.z + Math.sin(p.a) * 2)) p.a += Math.PI; }
    if (p.ground && p.wait <= 0) { p.vx += Math.cos(p.a) * 4 * dt; p.vz += Math.sin(p.a) * 4 * dt; } K.roll(w, p, dt, PHYS); if (p.lost) p.dead = true;
  }
  // Take n off the end of a line, at least one, and let them go where they were walking.
  function shed(w, t, n, by) {
    n = Math.min(t.score, Math.max(1, Math.round(n))); if (!n) return; w.m.hurt[t.id] = w.t;
    for (let i = 0; i < n; i++) { const [x, z] = trail(w, t, --t.score), a = w.rnd() * 6.28, s = 3 + w.rnd() * 6, on = w.floorAt(x, z) && K.wallDist(w, x, z) > .5; loose(w, on ? x : t.x, on ? z : t.z, { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + w.rnd() * 4, wait: .5, from: t.id }); }
    w.emit('scatter', { id: t.id, by, n, x: t.x, z: t.z });
  }
  function spawn(w) { const on = w.props.filter(p => p.kind === 'duck'), c = K.spot(w, c => !on.some(p => Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < 4)); if (c) loose(w, c.x, c.z, { y: 3 }); }
  TT.mode({
    id: 'ducks', name: 'Ducklings', either: true, openEdge: false, goal: 'Grow the longest line', what: 'Grow a line of ducklings. Cut through theirs', time: TIME,
    init(w) { w.m = { next: .9, trail: w.tubs.map(t => [[t.x, t.z]]), hurt: w.tubs.map(() => -9), n: 0 }; if (w.mode.teams) w.m.goals = [0, 0]; for (let i = 0; i < w.tubs.length + 3; i++) spawn(w); K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m, free = w.props.filter(p => p.kind === 'duck' && !p.dead); m.next -= dt; m.n++;
      if (m.next <= 0) { m.next = .6; if (free.length + w.tubs.reduce((n, t) => n + t.score, 0) < most(w)) spawn(w); }
      for (const t of w.flip ? w.tubs : w.tubs.slice().reverse()) {
        if (!live(t)) continue; const l = m.trail[t.id], d = Math.hypot(t.x - l[0][0], t.z - l[0][1]);
        if (d > 6) l.length = 0; if (d > 6 || d >= GAP) { l.unshift([t.x, t.z]); if (l.length > 160) l.length = 160; } // through a tunnel or back from a splash: the line forms again behind the car
        for (const p of free) if (!p.dead && p.wait <= 0 && !(p.from === t.id && p.age < 1) && p.y < 1.2 && Math.hypot(p.x - t.x, p.z - t.z) < t.r + p.r + .3) { p.dead = true; t.score++; w.emit('duck', { id: t.id, x: p.x, z: p.z }); }
        if (m.n % 3 === 0) for (const o of w.tubs) {
          if (o === t || o.team === t.team || !live(o) || !o.score || w.t - m.hurt[o.id] < GRACE) continue;
          for (let i = 0; i < o.score; i++) { const q = trail(w, o, i); if (Math.hypot(q[0] - t.x, q[1] - t.z) > 1.35) continue; const n = o.score - i; o.score = i; t.score += n; m.hurt[o.id] = w.t; w.emit('cut', { id: o.id, by: t.id, n, x: q[0], z: q[1] }); break; }
        }
      }
      if (m.goals) { m.goals[0] = m.goals[1] = 0; for (const t of w.tubs) m.goals[t.team] += t.score; }
      K.tick(w, dt, t => (m.goals ? m.goals[t.team] : t.score));
    },
    onHit(w, att, vic, power) { if (att.team !== vic.team && power > HARD && vic.score && w.t - w.m.hurt[vic.id] > GRACE) shed(w, vic, vic.score * TT.clamp((power - HARD) / 30, .15, .5), att.id); },
    onOut(w, t, by) { shed(w, t, t.score / 2, by); if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) {
      const b = t.brain; let best = null, bs = -1e9;
      for (const p of w.props) { if (p.kind !== 'duck' || p.dead || p.wait > .3) continue; const d = Math.hypot(p.x - t.x, p.z - t.z), s = 10 / (d + 3) + (b.duck === p.id ? .6 : 0); if (s > bs) { bs = s; best = { x: p.x, z: p.z, id: p.id }; } }
      if (S.wits) for (const o of w.tubs) if (o.team !== t.team && live(o) && o.score > 2 && w.t - w.m.hurt[o.id] > GRACE) for (let i = 0; i < o.score; i += 2) { const [x, z] = trail(w, o, i), d = Math.hypot(x - t.x, z - t.z), n = o.score - i, s = n * 7 * S.wits / (d + 5); if (d < 14 && s > bs) { bs = s; best = { x, z, id: -1 }; } } // cut a long line as near its car as can be reached
      if (!best) return null; b.duck = best.id; return { x: best.x, z: best.z, dash: true };
    },
    hud: (w, t) => t.score, trail
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
