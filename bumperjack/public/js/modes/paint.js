// Fresh Paint: wheels paint the hatches they roll over (cell.owner = tub id). A hard hit splats the attacker's
// colour round the victim and leaves the victim's wheels dry for a moment. Most deck painted when time runs out wins.
// Events: 'paint' {id,x,z,n, splat?, victim?}; plain ones come at most four times a second per tub.
(function (g) {
  const TT = g.TT, K = TT.kit, C = TT.CELL, TIME = 90;
  const cover = (w, x, z, r, f) => { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let k = Math.floor((z - r) / C); k <= Math.floor((z + r) / C); k++) { const c = w.cells.get(i + ',' + k); if (c && c.state === 'ok' && Math.hypot(c.x - x, c.z - z) < r + .5) f(c); } };
  TT.mode({
    id: 'paint', name: 'Fresh Paint', teams: false, openEdge: false, goal: 'Paint the most deck', time: TIME,
    init(w) { w.m = { dry: {}, n: {}, tick: {} }; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m;
      for (const t of w.tubs) {
        m.dry[t.id] = Math.max(0, (m.dry[t.id] || 0) - dt); m.tick[t.id] = (m.tick[t.id] || 0) - dt;
        if (t.state !== 'drive' || t.y > .3 || m.dry[t.id] > 0) continue;
        cover(w, t.x, t.z, t.r * .8, c => { if (c.owner !== t.id) { c.owner = t.id; m.n[t.id] = (m.n[t.id] || 0) + 1; } });
        if (m.n[t.id] && m.tick[t.id] <= 0) { w.emit('paint', { id: t.id, x: t.x, z: t.z, n: m.n[t.id] }); m.n[t.id] = 0; m.tick[t.id] = .25; }
      }
      const own = w.tubs.map(() => 0); for (const c of w.cells.values()) if (c.owner >= 0 && c.state !== 'gone') own[c.owner]++;
      w.tubs.forEach((t, i) => { t.score = own[i]; });
      K.tick(w, dt, t => t.score);
    },
    onHit(w, att, vic, power) {
      if (power < 8) return;
      let n = 0; cover(w, vic.x, vic.z, Math.min(3.2, 1.2 + power * .07), c => { if (c.owner !== att.id) { c.owner = att.id; n++; } });
      w.m.dry[vic.id] = Math.min(1.6, .5 + power * .05);
      w.emit('paint', { id: att.id, x: vic.x, z: vic.z, n, splat: true, victim: vic.id });
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) {
      const b = t.brain, m = w.m, lead = TT.rank(w, o => o.score)[0].id;
      // Splat a rival who is close in front of us: it paints their patch ours and dries their wheels.
      if (S.wits > .5 && m.dry[t.id] <= 0) {
        const c = TT.botChase(w, t, o => Math.hypot(o.x - t.x, o.z - t.z) < 6.5 && Math.abs(TT.angDiff(t.a, Math.atan2(o.z - t.z, o.x - t.x))) < .8);
        if (c) return c;
      }
      // Clever bots plan a run: the hatches they would paint along the straight line there, per second spent, turning included.
      const run = c => { const d = Math.hypot(c.x - t.x, c.z - t.z), k = Math.max(1, Math.round(d / 1.4)); let n = 0, last = null;
        for (let j = 1; j <= k; j++) { const q = w.cellAt(t.x + (c.x - t.x) * j / k, t.z + (c.z - t.z) * j / k); if (q && q !== last && q.state === 'ok' && q.owner !== t.id) n += q.owner === lead ? 1.3 : 1; last = q; }
        return n / (d + 3 + (1 - Math.cos(TT.angDiff(t.a, Math.atan2(c.z - t.z, c.x - t.x)))) * 4); };
      const cur = b.cell && w.cells.get(b.cell);
      const edge = c => c.wd == null ? (c.wd = w.walls.length ? TT.kit.wallDist(w, c.x, c.z) : 9) : c.wd; // squeezed against a wall: a car cannot get its middle over it
      if (cur && cur.owner !== t.id && cur.state === 'ok' && w.t < b.until && Math.hypot(cur.x - t.x, cur.z - t.z) > 1.2) return { x: cur.x, z: cur.z, dash: true };
      const cells = [...w.cells.values()].filter(c => c.state === 'ok'); let best = null, bs = -1;
      for (let n = 0; n < 6 + 70 * S.wits; n++) {
        const c = cells[Math.floor(w.rnd() * cells.length)]; if (!c || c.owner === t.id || edge(c) < 1.1 || (c === cur && w.t >= b.until)) continue;
        const s = S.wits ? run(c) : 1 / (Math.hypot(c.x - t.x, c.z - t.z) + 4);
        if (s > bs) { bs = s; best = c; }
      }
      if (!best) return null;
      b.cell = best.i + ',' + best.k; b.until = w.t + 1.5 + Math.hypot(best.x - t.x, best.z - t.z) / 7; return { x: best.x, z: best.z, dash: true };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
