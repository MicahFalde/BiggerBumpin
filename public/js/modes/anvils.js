// Anvils: they fall out of the sky, faster and faster, half of them aimed at somebody. The shadow shows where. Under one is a life gone, beside one is a shove. Last car left wins.
// w.m.list: {x, z, r, t (seconds to landing, then below 0 while it sits there), of}. Events: 'shade' {x, z}, 'clang' {x, z, r}, 'squash' {id, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, LIVES = 3, SIT = 1.5, NEAR = 3.4;
  const live = t => t.state === 'drive', late = w => Math.min(1, w.clock / 60);
  function aim(w) {
    const up = w.tubs.filter(live), k = late(w), big = w.rnd() < .12 + .1 * k, r = big ? 2.9 : 1.75, of = big ? 2.1 : 1.7 - .75 * k; let x, z; const t = up.length && w.rnd() < .5 ? up[Math.floor(w.rnd() * up.length)] : null;
    if (t && t.safe <= 0) { x = t.x + t.vx * of * .55 + (w.rnd() - .5) * 3; z = t.z + t.vz * of * .55 + (w.rnd() - .5) * 3; } if (x == null || !w.floorAt(x, z)) { const c = K.spot(w, null, 1); if (!c) return; x = c.x; z = c.z; }
    if (w.m.list.some(a => Math.hypot(a.x - x, a.z - z) < a.r + r)) return; w.m.list.push({ x, z, r, t: of, of, id: w.m.n++ }); w.emit('shade', { x, z });
  }
  function land(w, a) {
    w.emit('clang', { x: a.x, z: a.z, r: a.r });
    for (const t of w.tubs) {
      if (!live(t) || t.y > 2) continue; const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz) || .01;
      if (d < a.r + .25 && t.safe <= 0) { w.emit('squash', { id: t.id, x: t.x, z: t.z, a: t.a }); K.lose(w, t); }
      else if (d < a.r + NEAR) { const k = 17 * (1 - (d - a.r) / NEAR) + 3; t.vx += dx / d * k; t.vz += dz / d * k; t.stun = Math.max(t.stun, .2); }
    }
  }
  TT.mode({
    id: 'anvils', name: 'Anvils', teams: false, openEdge: false, goal: 'Mind your head', what: 'They land where the shadows are', lives: LIVES,
    init(w) { w.m = { gone: [], list: [], next: 1.2, n: 0 }; for (const t of w.tubs) t.lives = LIVES; },
    step(w, dt) {
      const m = w.m; m.next -= dt; if (m.next <= 0) { m.next = (1.05 - .8 * late(w)) * (.7 + .6 * w.rnd()) / (1 + Math.max(0, w.clock - 70) / 14); aim(w); }
      for (const a of m.list) {
        const was = a.t; a.t -= dt; if (was > 0 && a.t <= 0) land(w, a); if (a.t > 0 || a.t < -SIT) continue;
        for (const t of w.tubs) { if (!live(t)) continue; const h = TT.touch(t, a.x, a.z, a.r * .72); if (!h) continue; t.x -= h.nx * h.depth; t.z -= h.nz * h.depth; const v = t.vx * h.nx + t.vz * h.nz; if (v > 0) { t.vx -= 1.6 * v * h.nx; t.vz -= 1.6 * v * h.nz; if (v > 5) w.emit('wall', { id: t.id, power: v, x: a.x, z: a.z }); } }
      }
      m.list = m.list.filter(a => a.t > -SIT - .5); K.last(w);
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); if (--t.lives > 0) return true; w.m.gone.push(t.id); t.score = w.m.gone.length - 1; return false; },
    botGoal(w, t, S) {
      const over = w.m.list.filter(a => a.t > -SIT && Math.hypot(a.x - t.x, a.z - t.z) < 11), avoid = over.map(a => ({ x: a.x, z: a.z, r: a.r + 1 + S.look })), under = over.filter(a => a.t > 0 && a.t < .5 + 1.2 * S.look && Math.hypot(a.x - t.x, a.z - t.z) < a.r + 1.6);
      if (under.length) return Object.assign(K.flee(w, t, under), { avoid, busy: true }); const c = TT.botChase(w, t); return c && Object.assign(c, { avoid });
    },
    hud: (w, t) => t.lives, sit: SIT
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
