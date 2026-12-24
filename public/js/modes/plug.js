// Plughole: a drain opens in the floor and pulls everyone round and in, harder as time goes on. Go down it and that is a life. It shuts and opens somewhere else every STAY seconds. Last car left wins.
// w.m.hole = {x, z, k (0 shut to 1 open), r (how far it pulls)}. Events: 'spotNext' {x, z}, 'spot' {x, z}, 'gulp' {id, by, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, LIVES = 3, STAY = 11, WARN = 2.2, MOUTH = 1.75;
  const live = t => t.state === 'drive', power = w => .62 + Math.min(1.1, w.clock / 85) + Math.max(0, w.clock - 95) / 70, reach = w => 8 + Math.min(5, w.clock / 16);
  function place(w) { const m = w.m, h = m.hole, c = K.spot(w, c => !h || Math.hypot(h.x - c.x, h.z - c.z) > 11, 3) || { x: 0, z: 0 }; return { x: c.x, z: c.z, k: 0, r: reach(w) }; }
  // How hard the drain pulls at a distance, as a share of what the wheels can do without boost.
  const pull = (w, d) => { const h = w.m.hole; return d >= h.r ? 0 : power(w) * h.k * Math.pow(1 - d / h.r, .8); };
  TT.mode({
    id: 'plug', name: 'Plughole', teams: false, openEdge: false, goal: 'Stay out of the drain', what: 'A drain opens and drags everyone in', lives: LIVES,
    init(w) { w.m = { gone: [], hole: null, to: null, t: 2.5 }; for (const t of w.tubs) t.lives = LIVES; w.m.to = place(w); },
    step(w, dt) {
      const m = w.m; m.t -= dt;
      if (!m.to && m.t < WARN) { m.to = place(w); w.emit('spotNext', { x: m.to.x, z: m.to.z }); }
      if (m.t <= 0) { m.hole = m.to; m.to = null; m.t = STAY; w.emit('spot', { x: m.hole.x, z: m.hole.z }); }
      const h = m.hole; if (h) {
        h.k = Math.min(1, m.t < .8 ? m.t / .8 : h.k + dt * .9); h.r = reach(w);
        for (const t of w.tubs) {
          if (!live(t) || t.y > .5 || t.safe > 0) continue; const dx = h.x - t.x, dz = h.z - t.z, d = Math.hypot(dx, dz) || .01;
          if (d < MOUTH * h.k && h.k > .5) { const by = w.t - t.lastHitT < 3 ? t.lastHit : -1; w.emit('gulp', { id: t.id, by, x: h.x, z: h.z }); K.lose(w, t); continue; }
          const a = pull(w, d) * TT.PHYS.accel * dt; t.vx += (dx / d - dz / d * .45) * a; t.vz += (dz / d + dx / d * .45) * a;
        }
      }
      K.last(w);
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); if (--t.lives > 0) return true; w.m.gone.push(t.id); t.score = w.m.gone.length - 1; return false; },
    botGoal(w, t, S) {
      const m = w.m, h = m.hole; if (!h || h.k < .1) return null; const d = Math.hypot(h.x - t.x, h.z - t.z), avoid = [{ x: h.x, z: h.z, r: MOUTH + 2.2 + 2 * S.look }];
      if (d < MOUTH + 3 + 3 * S.wits * power(w)) return Object.assign(K.flee(w, t, [{ x: h.x, z: h.z }]), { avoid, busy: true });
      if (S.wits) for (const o of w.tubs) { // shove whoever is between us and the drain
        if (o === t || !live(o) || o.safe > 0) continue; const e = Math.hypot(h.x - o.x, h.z - o.z), q = Math.hypot(o.x - t.x, o.z - t.z); if (e < h.r * .8 && e < d && q < 9 && ((o.x - t.x) * (h.x - o.x) + (o.z - t.z) * (h.z - o.z)) / (e * q + .01) > .6) return { x: o.x, z: o.z, ram: true, avoid };
      }
      const c = TT.botChase(w, t, o => Math.hypot(h.x - o.x, h.z - o.z) > h.r * .5); return c ? Object.assign(c, { avoid }) : Object.assign(K.flee(w, t, [{ x: h.x, z: h.z }]), { avoid });
    },
    hud: (w, t) => t.lives, mouth: MOUTH
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
