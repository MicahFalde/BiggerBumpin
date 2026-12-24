// Rust: one car starts rusty and every car it touches goes rusty too. Three rounds, a different car rusty at the start of each.
// A second for every second clean, SPREAD for each car you turn, BEST for the last clean car. Most after three rounds wins (t.pts carries over).
// A rusty car is slower, and one that has just turned seizes up for HOT seconds before it can pass it on. Events: 'rust' {id, by, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 30, ROUNDS = 3, SPREAD = 5, BEST = 5, HOT = 5, DRAG = 1.3;
  const clean = w => w.tubs.filter(t => !t.rust);
  function infect(w, t, by) { t.rust = true; t.fx = {}; w.m.hot[t.id] = by < 0 ? .6 : HOT; w.emit('rust', { id: t.id, by, x: t.x, z: t.z }); if (by >= 0) w.tubs[by].pts += SPREAD; }
  function end(w) {
    const left = clean(w); for (const t of left) t.pts += BEST; for (const t of w.tubs) t.score = Math.floor(t.pts);
    if (w.round >= ROUNDS && !TT.kit.level(w, t => t.pts)) TT.endMatch(w, TT.rank(w, t => t.pts)); else TT.endRound(w, left.map(t => t.id));
  }
  TT.mode({
    id: 'rust', name: 'Rust', teams: false, openEdge: false, goal: 'Stay clean', what: 'Rust spreads by touch. Stay clean', time: TIME, rounds: ROUNDS,
    init(w) { w.m = { left: w.time || TIME, wait: .8, hot: w.tubs.map(() => 0) }; for (const t of w.tubs) { t.rust = false; if (w.round === 1) { t.pts = 0; t.began = false; } t.score = Math.floor(t.pts); } },
    step(w, dt) {
      const m = w.m;
      if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) { const p = w.tubs.filter(t => !t.began), t = (p.length ? p : w.tubs)[Math.floor(w.rnd() * (p.length || w.tubs.length))]; t.began = true; infect(w, t, -1); } return; }
      m.left = Math.max(0, m.left - dt); const k = Math.exp(-DRAG * dt);
      for (const t of w.tubs) { if (!t.rust) t.pts += dt; else { m.hot[t.id] = Math.max(0, m.hot[t.id] - dt); if (t.state === 'drive' && t.y < .1) { const q = m.hot[t.id] > 0 ? k * k * k : k; t.vx *= q; t.vz *= q; } } t.score = Math.floor(t.pts); }
      if (clean(w).length <= 1 || m.left <= 0) end(w);
    },
    onHit(w, att, vic) { if (!att.rust === !vic.rust) return; const r = att.rust ? att : vic, c = att.rust ? vic : att; if (c.safe <= 0 && w.m.hot[r.id] <= 0) infect(w, c, r.id); },
    botGoal(w, t, S) {
      if (t.rust) return TT.botChase(w, t, o => !o.rust);
      const near = w.tubs.filter(o => o.rust && o.state === 'drive' && Math.hypot(o.x - t.x, o.z - t.z) < 6 + 8 * S.wits);
      return near.length ? K.flee(w, t, near) : { x: t.x + Math.cos(w.t * .5 + t.id) * 6, z: t.z + Math.sin(w.t * .5 + t.id) * 6, slow: true };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
