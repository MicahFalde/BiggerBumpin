// Fresh Paint: wheels paint the hatches they roll over (cell.owner = tub id). A hard hit splats the attacker's
// colour round the victim, who goes on painting all the same. Every hatch you hold pays a
// point a second, so early paint is worth more. Close a loop of your own colour and the bare hatches inside turn yours, with a share of
// each rival's land: see fill. A rival caught in it is stuck in wet paint (fx.goo): slow, no boost. Most points when time runs out wins.
// Events: 'paint' {id,x,z,n, splat?, victim?}; plain ones come at most four times a second per tub; 'fill' {id,x,z,n,cells} lists what changed hands; 'caught' {id,by,x,z}.
(function (g) {
  // One loop used to wipe a small player out. SHARE: it costs a rival this much of all they hold, plus up to MORE when they hold as much as whoever drew it. SAFE: it never takes their last few.
  const TT = g.TT, K = TT.kit, C = TT.CELL, TIME = 120, STUCK = 3, PROOF = 2.5, SHARE = .2, MORE = .3, SAFE = 12;
  const cover = (w, x, z, r, f) => { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let k = Math.floor((z - r) / C); k <= Math.floor((z + r) / C); k++) { const c = w.cells.get(i + ',' + k); if (c && c.state === 'ok' && Math.hypot(c.x - x, c.z - z) < r + C * .3) f(c); } };
  // Everything that cannot reach the outside without crossing this colour is inside a loop. Walls and holes do not close one: only paint does.
  function fill(w, id) {
    const R = w.arena.size + 1, N = R * 2, open = new Uint8Array(N * N), q = [0]; open[0] = 1;
    while (q.length) { const c = q.pop(), x = c % N, y = (c - x) / N; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const j = b * N + a; if (a < 0 || b < 0 || a >= N || b >= N || open[j]) continue; const o = w.cells.get((a - R) + ',' + (b - R)); if (o && o.owner === id && o.state !== 'gone') continue; open[j] = 1; q.push(j); } }
    const inside = new Set(), held = w.tubs.map(() => 0);
    for (const c of w.cells.values()) {
      if (c.owner >= 0 && c.state !== 'gone') held[c.owner]++;
      if (c.state === 'ok' && c.owner !== id && !open[(c.k + R) * N + c.i + R]) inside.add(c); else if (c.ringed === id) c.ringed = -1; // the ring round it broke, so the next one counts again
    }
    // What a loop leaves a rival is marked (c.ringed): being ringed counts once, or every hatch painted anywhere would take another bite and freeze them again.
    const left = held.map(n => Math.min(Math.floor(n * (SHARE + MORE * Math.min(1, n / Math.max(1, held[id])))), Math.max(0, n - SAFE))), got = [], stuck = [];
    for (const first of inside) {
      const patch = [first]; inside.delete(first);
      for (const c of patch) for (const [i, k] of [[c.i + 1, c.k], [c.i - 1, c.k], [c.i, c.k + 1], [c.i, c.k - 1]]) { const o = w.cells.get(i + ',' + k); if (inside.delete(o)) patch.push(o); }
      if (patch.some(c => c.ringed === id)) { for (const c of patch) c.ringed = id; continue; }
      const had = got.length, cars = w.tubs.filter(t => t.id !== id && t.state === 'drive' && patch.includes(w.cellAt(t.x, t.z)));
      for (const c of patch) if (c.owner < 0) got.push(c);
      for (const r of w.tubs) {
        const land = patch.filter(c => c.owner === r.id); if (!land.length) continue;
        const from = cars.includes(r) ? r : { x: land.reduce((s, c) => s + c.x, 0) / land.length, z: land.reduce((s, c) => s + c.z, 0) / land.length }, far = c => (c.x - from.x) ** 2 + (c.z - from.z) ** 2;
        land.sort((a, b) => far(b) - far(a)); const lost = land.splice(0, left[r.id]); left[r.id] -= lost.length; got.push(...lost); for (const c of land) c.ringed = id; // they keep what is nearest their car
      }
      if (got.length - had > 3) stuck.push(...cars.filter(t => held[t.id] > SAFE));
    }
    if (!got.length) return;
    for (const c of got) { c.owner = id; c.ringed = -1; }
    if (got.length > 3) w.emit('fill', { id, n: got.length, x: got.reduce((s, c) => s + c.x, 0) / got.length, z: got.reduce((s, c) => s + c.z, 0) / got.length, cells: got.map(c => [c.x, c.z]) });
    for (const t of stuck) if (!t.fx.goo && !t.fx.gooproof) {
      t.fx.goo = STUCK; t.fx.gooproof = STUCK + PROOF; t.boosting = false; t.vx *= .25; t.vz *= .25; w.emit('caught', { id: t.id, by: id, x: t.x, z: t.z });
    }
  }
  TT.mode({
    id: 'paint', name: 'Fresh Paint', teams: false, openEdge: false, goal: 'Hold squares. Close a loop to fill it', what: 'Every square you hold pays each second', time: TIME,
    init(w) { w.m = { n: {}, tick: {}, pts: w.tubs.map(() => 0) }; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m;
      for (const t of w.tubs) {
        m.tick[t.id] = (m.tick[t.id] || 0) - dt;
        if (t.state !== 'drive') continue; // nothing stops the paint: not a hit, not a hop
        let fresh = 0; cover(w, t.x, t.z, t.r * .8, c => { if (c.owner !== t.id) { c.owner = t.id; fresh++; } }); if (fresh) { m.n[t.id] = (m.n[t.id] || 0) + fresh; fill(w, t.id); }
        if (m.n[t.id] && m.tick[t.id] <= 0) { w.emit('paint', { id: t.id, x: t.x, z: t.z, n: m.n[t.id] }); m.n[t.id] = 0; m.tick[t.id] = .25; }
      }
      const own = w.tubs.map(() => 0); for (const c of w.cells.values()) if (c.owner >= 0 && c.state !== 'gone') own[c.owner]++;
      w.tubs.forEach((t, i) => { m.pts[i] += own[i] * dt; t.score = Math.floor(m.pts[i]); });
      K.tick(w, dt, t => t.score);
    },
    onHit(w, att, vic, power) {
      if (power < 8) return;
      let n = 0; cover(w, vic.x, vic.z, Math.min(3.2, 1.2 + power * .07), c => { if (c.owner !== att.id) { c.owner = att.id; n++; } }); if (n) fill(w, att.id);
      w.emit('paint', { id: att.id, x: vic.x, z: vic.z, n, splat: true, victim: vic.id });
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) {
      const b = t.brain, lead = TT.rank(w, o => o.score)[0].id;
      // Splat a rival who is close in front of us: it paints their patch ours.
      if (S.wits > .5) {
        const c = TT.botChase(w, t, o => Math.hypot(o.x - t.x, o.z - t.z) < 6.5 && Math.abs(TT.angDiff(t.a, Math.atan2(o.z - t.z, o.x - t.x))) < .8);
        if (c) return c;
      }
      // Loops: out along one side, across, and back to where the paint began. Better bots try it more often and give up when it takes too long.
      if (b.loop) { const p = b.loop[0]; if (w.t > b.loopEnd) b.loop = null; else if (Math.hypot(p.x - t.x, p.z - t.z) < 2) { b.loop.shift(); if (!b.loop.length) b.loop = null; } if (b.loop) return { x: b.loop[0].x, z: b.loop[0].z, dash: true }; }
      if (w.t > (b.loopNext || 0)) { b.loopNext = w.t + 7 - 4 * S.wits + w.rnd() * 3;
        if (w.rnd() < .15 + .75 * S.wits) { const a = (5 + w.rnd() * 4) * TT.ROOM, c = (5 + w.rnd() * 3) * TT.ROOM, sx = t.x > 0 ? -1 : 1, sz = t.z > 0 ? -1 : 1, at = [[a * sx, 0], [a * sx, c * sz], [0, c * sz], [0, 0]].map(([x, z]) => ({ x: t.x + x, z: t.z + z }));
          if (at.every(p => { const q = w.cellAt(p.x, p.z); return q && q.state === 'ok' && K.wallDist(w, p.x, p.z) > 1.6; })) { b.loop = at; b.loopEnd = w.t + 7; return { x: at[0].x, z: at[0].z, dash: true }; } } }
      // Clever bots plan a run: the hatches they would paint along the straight line there, per second spent, turning included.
      const run = c => { const d = Math.hypot(c.x - t.x, c.z - t.z), k = Math.max(1, Math.round(d / (C * .7))); let n = 0, last = null;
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
