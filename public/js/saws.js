// Buzz saws for any mode and any arena: a saw comes out of the wall after a warning, runs a straight lane and goes back in at the far end.
// TT.saws.launch(w, {x1,z1,x2,z2}, {warn, v, r}) sends one (all of the last part optional). TT.saws.avoid(w): what bots steer round, in every mode.
// A hit always knocks and spins the car, at most once a second for each saw. It costs health when the mode has hurt(w, t, n, by), and calls onSaw(w, t) when the mode has that.
// An arena with lanes runs its own saws in every mode; TT.saws.wild (random lanes, for the modes about wrecking) then does nothing.
// Events: 'saw' {id (the prop's), x1, z1, x2, z2, x, z, warn}, 'sawGo' {x, z}, 'sawHit' {id, x, z}. The prop: {kind:'saw', x, z, vx, vz, r, warn (seconds left), of (the full warning), go (distance left), x1, z1, x2, z2}.
(function (g) {
  const TT = g.TT, D = { warn: 1.6, v: 19, r: 1.5, hurt: 30, push: 17 };
  function step(w, p, dt) {
    if (p.warn > 0) { p.warn -= dt; if (p.warn <= 0) w.emit('sawGo', { x: p.x, z: p.z }); return; }
    p.x += p.vx * dt; p.z += p.vz * dt; if ((p.go -= p.v * dt) <= 0) { p.dead = true; return; }
    for (const t of w.tubs) {
      if (t.state !== 'drive' || t.y > 1.4 || t.safe > 0 || w.t - (p.cut[t.id] || -9) < 1) continue; const h = TT.touch(t, p.x, p.z, p.r); if (!h) continue;
      p.cut[t.id] = w.t; t.vx += -h.nx * D.push + p.vx * .35; t.vz += -h.nz * D.push + p.vz * .35; TT.twist(t, h.arm, -5); t.stun = Math.max(t.stun, .4); w.emit('sawHit', { id: t.id, x: p.x, z: p.z });
      if (w.mode.onSaw) w.mode.onSaw(w, t); if (w.mode.hurt) w.mode.hurt(w, t, D.hurt, -1);
    }
  }
  const S = TT.saws = {
    launch(w, l, o) {
      const q = Object.assign({}, D, o), d = Math.hypot(l.x2 - l.x1, l.z2 - l.z1) || 1, at = { x1: l.x1, z1: l.z1, x2: l.x2, z2: l.z2 };
      const p = w.addProp(Object.assign({ kind: 'saw', x: l.x1, z: l.z1, vx: (l.x2 - l.x1) / d * q.v, vz: (l.z2 - l.z1) / d * q.v, v: q.v, r: q.r, go: d, warn: q.warn, of: q.warn, cut: {}, step }, at));
      w.emit('saw', Object.assign({ id: p.id, warn: q.warn, x: l.x1, z: l.z1 }, at)); return p;
    },
    // Circles over the next second of every saw's run. A lane that is only warning is still safe to cross early on.
    avoid(w) {
      const out = []; for (const p of w.props) if (p.kind === 'saw' && p.warn < .6) for (let s = 0; s <= Math.min(p.go, p.v); s += 1.6) out.push({ x: p.x + p.vx / p.v * s, z: p.z + p.vz / p.v * s, r: p.r + 1.4 });
      return out;
    },
    // A straight run from rim to rim that keeps clear of whatever stands in the middle; null when none turned up this time.
    lane(w) {
      const stand = w.walls.filter(s => s.kind !== 'rail' && s.kind !== 'board');
      for (let n = 0; n < 24; n++) {
        const c = TT.kit.spot(w); if (!c) return null; const a = w.rnd() * Math.PI, dx = Math.cos(a), dz = Math.sin(a), far = s => { let d = 0; while (d < 160 && w.floorAt(c.x + dx * s * d, c.z + dz * s * d)) d += .5; return d * s; }, p = far(-1), q = far(1); if (q - p < 20) continue;
        let ok = true;
        for (let d = p + 1; d < q - 1 && ok; d += .7) for (const s of stand) { const x = c.x + dx * d, z = c.z + dz * d, ex = s.x2 - s.x1, ez = s.z2 - s.z1, L = ex * ex + ez * ez, u = L ? TT.clamp(((x - s.x1) * ex + (z - s.z1) * ez) / L, 0, 1) : 0; if (Math.hypot(x - s.x1 - ex * u, z - s.z1 - ez * u) < s.r + D.r + .2) { ok = false; break; } }
        if (ok) { const f = w.rnd() < .5; return { x1: c.x + dx * (f ? p : q), z1: c.z + dz * (f ? p : q), x2: c.x + dx * (f ? q : p), z2: c.z + dz * (f ? q : p) }; }
      }
      return null;
    },
    // Random saws, about one every gap seconds. Call it every step.
    wild(w, dt, gap) {
      if (w.arena.lanes) return; const m = w.m; if (m.saw == null) m.saw = gap;
      if ((m.saw -= dt) <= 0) { m.saw = gap * (.75 + w.rnd() * .5); const l = S.lane(w); if (l) S.launch(w, l); else m.saw = 1; }
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
